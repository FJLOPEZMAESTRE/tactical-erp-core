"""Models for RawMaterial, GarmentTemplate, and BillOfMaterials (BOM)."""
from __future__ import annotations

from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from apps.core.models import TimeStampedUUIDModel
from apps.core.utils import quantize_money


class RawMaterial(TimeStampedUUIDModel):
    """Fabric, thread, zipper, velcro, or tactical hardware tracked in inventory."""

    class MeasureUnit(models.TextChoices):
        METERS = "M", "Metros (m)"
        UNITS = "U", "Unidades (u)"
        SPOOLS = "S", "Conos (s)"

    sku = models.CharField(
        max_length=40,
        unique=True,
        db_index=True,
        verbose_name="SKU",
    )
    name = models.CharField(max_length=180, verbose_name="Nombre del Insumo")
    unit = models.CharField(
        max_length=4,
        choices=MeasureUnit.choices,
        default=MeasureUnit.METERS,
        verbose_name="Unidad de Medida",
    )
    current_stock = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        default=Decimal("0.000"),
        validators=[MinValueValidator(Decimal("0.000"))],
        verbose_name="Stock Actual",
    )
    minimum_stock = models.DecimalField(
        max_digits=12,
        decimal_places=3,
        default=Decimal("0.000"),
        validators=[MinValueValidator(Decimal("0.000"))],
        verbose_name="Stock Mínimo (Punto de Reorden)",
    )
    unit_cost_usd = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
        verbose_name="Costo Unitario (USD)",
    )

    class Meta:
        verbose_name = "Materia Prima / Insumo"
        verbose_name_plural = "Materias Primas / Insumos"
        ordering = ["sku"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(current_stock__gte=0),
                name="raw_material_current_stock_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(minimum_stock__gte=0),
                name="raw_material_minimum_stock_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(unit_cost_usd__gte=0),
                name="raw_material_unit_cost_non_negative",
            ),
        ]

    @property
    def is_low_stock(self) -> bool:
        """Returns True when current inventory is at or below the reorder threshold."""
        return self.current_stock <= self.minimum_stock

    def __str__(self) -> str:
        return f"[{self.sku}] {self.name} ({self.current_stock} {self.unit})"


class GarmentTemplate(TimeStampedUUIDModel):
    """Base tactical or industrial garment specification with standard BOM recipe."""

    sku = models.CharField(
        max_length=40,
        unique=True,
        db_index=True,
        verbose_name="SKU Prenda",
    )
    name = models.CharField(max_length=180, verbose_name="Nombre de la Prenda")
    description = models.TextField(blank=True, verbose_name="Especificación Técnica")
    base_price_usd = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        verbose_name="Precio Base de Venta (USD)",
    )
    materials = models.ManyToManyField(
        RawMaterial,
        through="BillOfMaterials",
        related_name="garment_templates",
        verbose_name="Insumos Requeridos (BOM)",
    )

    class Meta:
        verbose_name = "Plantilla de Prenda"
        verbose_name_plural = "Plantillas de Prendas"
        ordering = ["sku"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(base_price_usd__gt=0),
                name="garment_base_price_positive",
            ),
        ]

    @property
    def estimated_material_cost_usd(self) -> Decimal:
        """Calculates theoretical raw material cost per garment unit from BOM."""
        total = sum(
            (item.quantity_required * item.raw_material.unit_cost_usd for item in self.bom_items.select_related("raw_material").all()),
            Decimal("0.00"),
        )
        return quantize_money(total)

    def __str__(self) -> str:
        return f"[{self.sku}] {self.name} (${self.base_price_usd})"


class BillOfMaterials(TimeStampedUUIDModel):
    """Through model defining exact material consumption per single garment unit."""

    garment = models.ForeignKey(
        GarmentTemplate,
        on_delete=models.CASCADE,
        related_name="bom_items",
        verbose_name="Prenda",
    )
    raw_material = models.ForeignKey(
        RawMaterial,
        on_delete=models.PROTECT,
        related_name="bom_usages",
        verbose_name="Materia Prima",
    )
    quantity_required = models.DecimalField(
        max_digits=10,
        decimal_places=3,
        validators=[MinValueValidator(Decimal("0.001"))],
        verbose_name="Cantidad Requerida por Unidad",
    )

    class Meta:
        verbose_name = "Línea de BOM"
        verbose_name_plural = "Líneas de BOM"
        ordering = ["raw_material__sku"]
        constraints = [
            models.UniqueConstraint(
                fields=["garment", "raw_material"],
                name="unique_material_per_garment_bom",
            ),
            models.CheckConstraint(
                condition=models.Q(quantity_required__gt=0),
                name="bom_quantity_required_positive",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.garment.sku} -> {self.raw_material.sku} x {self.quantity_required}"
