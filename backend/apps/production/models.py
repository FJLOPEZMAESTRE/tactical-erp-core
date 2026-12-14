"""
Domain models for ProductionOrder, ProductionOrderItem, and immutable OrderStatusLog.
Implements deterministic state transitions and pessimistic locking for BOM inventory deduction.
"""
from __future__ import annotations

import uuid
from collections import defaultdict
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone

from apps.catalog.models import GarmentTemplate, RawMaterial
from apps.clients.models import Client, MeasurementProfile
from apps.core.exceptions import (
    DomainRuleError,
    InsufficientStockError,
    InvalidStateTransitionError,
)
from apps.core.models import TimeStampedUUIDModel
from apps.core.utils import quantize_money, quantize_qty


class ProductionOrder(TimeStampedUUIDModel):
    """
    Transactional custom manufacturing order for tactical & industrial uniforms.
    """

    class OrderStatus(models.TextChoices):
        DRAFT = "DRAFT", "Borrador"
        QUOTED = "QUOTED", "Cotizada"
        IN_CUTTING = "IN_CUTTING", "En Corte"
        EMBROIDERY = "EMBROIDERY", "En Bordado / Estampado"
        ASSEMBLY = "ASSEMBLY", "En Confección / Ensamble"
        QUALITY_CONTROL = "QUALITY_CONTROL", "Control de Calidad"
        DELIVERED = "DELIVERED", "Entregada"
        CANCELLED = "CANCELLED", "Cancelada"

    class PaymentStatus(models.TextChoices):
        PENDING = "PENDING", "Pendiente"
        PARTIAL = "PARTIAL", "Abono Parcial"
        PAID = "PAID", "Pagada"

    ALLOWED_TRANSITIONS: dict[str, tuple[str, ...]] = {
        OrderStatus.DRAFT: (OrderStatus.QUOTED, OrderStatus.CANCELLED),
        OrderStatus.QUOTED: (OrderStatus.IN_CUTTING, OrderStatus.CANCELLED),
        OrderStatus.IN_CUTTING: (OrderStatus.EMBROIDERY, OrderStatus.CANCELLED),
        OrderStatus.EMBROIDERY: (OrderStatus.ASSEMBLY, OrderStatus.CANCELLED),
        OrderStatus.ASSEMBLY: (OrderStatus.QUALITY_CONTROL, OrderStatus.CANCELLED),
        OrderStatus.QUALITY_CONTROL: (OrderStatus.DELIVERED, OrderStatus.CANCELLED),
        OrderStatus.DELIVERED: (),
        OrderStatus.CANCELLED: (),
    }

    code = models.CharField(
        max_length=24,
        unique=True,
        blank=True,
        db_index=True,
        verbose_name="Código de Orden",
    )
    client = models.ForeignKey(
        Client,
        on_delete=models.PROTECT,
        related_name="orders",
        verbose_name="Cliente",
    )
    status = models.CharField(
        max_length=24,
        choices=OrderStatus.choices,
        default=OrderStatus.DRAFT,
        db_index=True,
        verbose_name="Estado de Producción",
    )
    due_date = models.DateField(
        null=True,
        blank=True,
        verbose_name="Fecha Compromiso de Entrega",
    )
    notes = models.TextField(blank=True, verbose_name="Instrucciones Operativas")
    stock_deducted = models.BooleanField(
        default=False,
        verbose_name="Inventario Descontado",
    )

    class Meta:
        verbose_name = "Orden de Producción"
        verbose_name_plural = "Órdenes de Producción"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.code} - {self.client.name} [{self.status}]"

    @classmethod
    def _generate_next_code(cls) -> str:
        year = timezone.now().year
        prefix = f"ORD-{year}-"
        last_order = (
            cls.objects.select_for_update()
            .filter(code__startswith=prefix)
            .order_by("-code")
            .first()
        )
        next_seq = 1
        if last_order and last_order.code:
            try:
                next_seq = int(last_order.code.split("-")[-1]) + 1
            except (ValueError, IndexError):
                next_seq = cls.objects.filter(code__startswith=prefix).count() + 1
        return f"{prefix}{next_seq:04d}"

    def save(self, *args: Any, **kwargs: Any) -> None:
        if not self.code:
            with transaction.atomic():
                self.code = self._generate_next_code()
                super().save(*args, **kwargs)
            return
        super().save(*args, **kwargs)

    # --------------------------------------------------------------------------
    # Calculated Financial Properties (Strict Decimal)
    # --------------------------------------------------------------------------
    @property
    def total_amount_usd(self) -> Decimal:
        total = sum(
            (Decimal(item.quantity) * item.unit_price_usd for item in self.items.all()),
            Decimal("0.00"),
        )
        return quantize_money(total)

    @property
    def total_paid_usd(self) -> Decimal:
        paid = sum(
            (payment.amount_usd for payment in self.payments.all()),
            Decimal("0.00"),
        )
        return quantize_money(paid)

    @property
    def balance_due_usd(self) -> Decimal:
        balance = self.total_amount_usd - self.total_paid_usd
        return quantize_money(max(Decimal("0.00"), balance))

    @property
    def payment_status(self) -> str:
        total = self.total_amount_usd
        paid = self.total_paid_usd
        if total > Decimal("0.00") and paid >= total:
            return self.PaymentStatus.PAID
        if paid > Decimal("0.00"):
            return self.PaymentStatus.PARTIAL
        return self.PaymentStatus.PENDING

    @property
    def allowed_next_statuses(self) -> list[str]:
        return list(self.ALLOWED_TRANSITIONS.get(self.status, ()))

    # --------------------------------------------------------------------------
    # Deterministic Transactional State Machine
    # --------------------------------------------------------------------------
    @transaction.atomic
    def transition_to(
        self,
        new_status: str,
        user: Any = None,
        comment: str = "",
    ) -> "OrderStatusLog":
        """
        Atomically transitions the production order to `new_status`.
        When entering `IN_CUTTING` for the first time (`stock_deducted=False`),
        acquires pessimistic row locks (`select_for_update`) on required RawMaterials,
        validates BOM stock availability, deducts inventory, and records an immutable log.
        """
        locked_order = ProductionOrder.objects.select_for_update().get(pk=self.pk)
        current_status = locked_order.status
        self.status = current_status
        self.stock_deducted = locked_order.stock_deducted

        valid_statuses = {choice for choice, _ in self.OrderStatus.choices}
        if new_status not in valid_statuses:
            raise InvalidStateTransitionError(
                f"Estado destino inválido: '{new_status}'."
            )

        allowed_targets = self.ALLOWED_TRANSITIONS.get(current_status, ())
        if new_status not in allowed_targets:
            allowed_str = ", ".join(allowed_targets) if allowed_targets else "ninguno (estado terminal)"
            raise InvalidStateTransitionError(
                f"Transición no permitida de '{current_status}' a '{new_status}'. "
                f"Transiciones válidas desde '{current_status}': {allowed_str}."
            )

        if new_status == self.OrderStatus.IN_CUTTING and not locked_order.stock_deducted:
            self._deduct_bom_inventory_locked()
            self.stock_deducted = True

        self.status = new_status
        self.save(update_fields=["status", "stock_deducted", "updated_at"])

        actor = user if (user is not None and getattr(user, "is_authenticated", False)) else None
        log_entry = OrderStatusLog.objects.create(
            order=self,
            from_status=current_status,
            to_status=new_status,
            changed_by=actor,
            comment=comment or "",
        )
        return log_entry

    def _deduct_bom_inventory_locked(self) -> None:
        """
        Explodes BOM across all order items, locks RawMaterial rows in PK order
        to avoid deadlocks, verifies sufficiency, and deducts stock atomically.
        """
        order_items = list(
            self.items.select_related("garment_template").prefetch_related(
                "garment_template__bom_items"
            )
        )
        if not order_items:
            raise DomainRuleError(
                "No se puede pasar la orden a IN_CUTTING sin ítems de producción registrados."
            )

        required_by_material: dict[uuid.UUID, Decimal] = defaultdict(lambda: Decimal("0.000"))
        for order_item in order_items:
            qty_multiplier = Decimal(order_item.quantity)
            for bom_line in order_item.garment_template.bom_items.all():
                required_by_material[bom_line.raw_material_id] += (
                    qty_multiplier * bom_line.quantity_required
                )

        if not required_by_material:
            return

        sorted_material_ids = sorted(required_by_material.keys())
        locked_materials = {
            mat.pk: mat
            for mat in RawMaterial.objects.select_for_update()
            .filter(pk__in=sorted_material_ids)
            .order_by("pk")
        }

        shortages: list[str] = []
        for mat_id in sorted_material_ids:
            material = locked_materials[mat_id]
            required_qty = quantize_qty(required_by_material[mat_id])
            if material.current_stock < required_qty:
                deficit = quantize_qty(required_qty - material.current_stock)
                shortages.append(
                    f"{material.sku} ({material.name}): requerido {required_qty} {material.unit}, "
                    f"disponible {material.current_stock} {material.unit} (faltan {deficit} {material.unit})"
                )

        if shortages:
            raise InsufficientStockError(
                "Stock insuficiente de materia prima para iniciar corte: " + "; ".join(shortages)
            )

        for mat_id in sorted_material_ids:
            material = locked_materials[mat_id]
            required_qty = quantize_qty(required_by_material[mat_id])
            material.current_stock = quantize_qty(material.current_stock - required_qty)
            material.save(update_fields=["current_stock", "updated_at"])


class ProductionOrderItem(TimeStampedUUIDModel):
    """Line item in a production order specifying garment, size/profile, and quantity."""

    order = models.ForeignKey(
        ProductionOrder,
        on_delete=models.CASCADE,
        related_name="items",
        verbose_name="Orden de Producción",
    )
    garment_template = models.ForeignKey(
        GarmentTemplate,
        on_delete=models.PROTECT,
        related_name="order_items",
        verbose_name="Prenda Base",
    )
    measurement_profile = models.ForeignKey(
        MeasurementProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
        verbose_name="Ficha de Medidas (Opcional)",
    )
    quantity = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1)],
        verbose_name="Cantidad",
    )
    unit_price_usd = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        verbose_name="Precio Unitario Acordado (USD)",
    )
    customization_notes = models.TextField(
        blank=True,
        verbose_name="Personalización (Bordados, Logos, Cintas Reflectivas)",
    )

    class Meta:
        verbose_name = "Ítem de Orden de Producción"
        verbose_name_plural = "Ítems de Orden de Producción"
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantity__gte=1),
                name="order_item_quantity_at_least_one",
            ),
            models.CheckConstraint(
                condition=models.Q(unit_price_usd__gt=0),
                name="order_item_unit_price_positive",
            ),
        ]

    @property
    def line_total_usd(self) -> Decimal:
        return quantize_money(Decimal(self.quantity) * self.unit_price_usd)

    def save(self, *args: Any, **kwargs: Any) -> None:
        if self.unit_price_usd is None and self.garment_template_id:
            self.unit_price_usd = self.garment_template.base_price_usd
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.order.code} | {self.garment_template.sku} x {self.quantity}"


class OrderStatusLog(TimeStampedUUIDModel):
    """Immutable audit trail record for every ProductionOrder state transition."""

    order = models.ForeignKey(
        ProductionOrder,
        on_delete=models.CASCADE,
        related_name="status_logs",
        verbose_name="Orden de Producción",
    )
    from_status = models.CharField(
        max_length=24,
        choices=ProductionOrder.OrderStatus.choices,
        verbose_name="Estado Anterior",
    )
    to_status = models.CharField(
        max_length=24,
        choices=ProductionOrder.OrderStatus.choices,
        verbose_name="Nuevo Estado",
    )
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="production_status_changes",
        verbose_name="Usuario Responsable",
    )
    comment = models.TextField(blank=True, verbose_name="Comentario de Auditoría")

    class Meta:
        verbose_name = "Log de Estado de Orden"
        verbose_name_plural = "Logs de Estado de Órdenes"
        ordering = ["created_at"]

    def save(self, *args: Any, **kwargs: Any) -> None:
        if not self._state.adding:
            raise ValidationError("Los registros de auditoría OrderStatusLog son inmutables.")
        super().save(*args, **kwargs)

    def delete(self, *args: Any, **kwargs: Any) -> tuple[int, dict[str, int]]:
        raise ValidationError("Los registros de auditoría OrderStatusLog no pueden eliminarse.")

    def __str__(self) -> str:
        return f"{self.order.code}: {self.from_status} -> {self.to_status}"
