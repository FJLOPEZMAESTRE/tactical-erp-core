"""
Domain models for ExchangeRate (USD/VES) and Payment (fractional installments).
Enforces rate freezing, ROUND_HALF_UP local currency conversion, and balance guards.
"""
from __future__ import annotations

from decimal import Decimal
from typing import Any

from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone

from apps.core.exceptions import DomainRuleError, OverpaymentError
from apps.core.models import TimeStampedUUIDModel
from apps.core.utils import quantize_money, quantize_rate
from apps.production.models import ProductionOrder


class ExchangeRate(TimeStampedUUIDModel):
    """Historical exchange rate snapshot (e.g., USD -> VES from BCV or Manual entry)."""

    class RateSource(models.TextChoices):
        BCV = "BCV", "Banco Central de Venezuela (BCV)"
        MANUAL = "Manual", "Tasa Manual / Operativa"

    currency_code = models.CharField(
        max_length=3,
        default="VES",
        db_index=True,
        verbose_name="Código de Moneda",
    )
    rate_to_usd = models.DecimalField(
        max_digits=14,
        decimal_places=4,
        validators=[MinValueValidator(Decimal("0.0001"))],
        verbose_name="Tasa por 1 USD",
    )
    source = models.CharField(
        max_length=20,
        choices=RateSource.choices,
        default=RateSource.BCV,
        verbose_name="Fuente",
    )
    effective_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
        verbose_name="Fecha de Vigencia",
    )

    class Meta:
        verbose_name = "Tasa de Cambio"
        verbose_name_plural = "Tasas de Cambio"
        ordering = ["-effective_at", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(rate_to_usd__gt=0),
                name="exchange_rate_positive",
            ),
        ]

    @classmethod
    def get_latest_rate(cls, currency_code: str = "VES") -> "ExchangeRate | None":
        """Returns the most recent effective exchange rate for the target currency."""
        return (
            cls.objects.filter(currency_code=currency_code.upper())
            .order_by("-effective_at", "-created_at")
            .first()
        )

    def save(self, *args: Any, **kwargs: Any) -> None:
        self.currency_code = self.currency_code.upper()
        self.rate_to_usd = quantize_rate(self.rate_to_usd)
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"1 USD = {self.rate_to_usd} {self.currency_code} ({self.source})"


class Payment(TimeStampedUUIDModel):
    """
    Fractional or full payment against a ProductionOrder with frozen exchange rate
    and strict financial rounding (ROUND_HALF_UP).
    """

    class PaymentMethod(models.TextChoices):
        ZELLE = "ZELLE", "Zelle (USD)"
        CASH_USD = "CASH_USD", "Efectivo Divisas (USD)"
        WIRE_TRANSFER = "WIRE_TRANSFER", "Transferencia Bancaria"
        MOBILE_PAYMENT = "MOBILE_PAYMENT", "Pago Móvil Interbancario"

    receipt_number = models.CharField(
        max_length=24,
        unique=True,
        blank=True,
        db_index=True,
        verbose_name="Número de Recibo",
    )
    order = models.ForeignKey(
        ProductionOrder,
        on_delete=models.PROTECT,
        related_name="payments",
        verbose_name="Orden de Producción",
    )
    amount_usd = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        verbose_name="Monto Abonado (USD)",
    )
    exchange_rate_applied = models.DecimalField(
        max_digits=14,
        decimal_places=4,
        blank=True,
        verbose_name="Tasa Cambiaria Congelada (VES/USD)",
    )
    amount_local_currency = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        blank=True,
        verbose_name="Equivalente en Moneda Local (VES)",
    )
    payment_method = models.CharField(
        max_length=24,
        choices=PaymentMethod.choices,
        default=PaymentMethod.ZELLE,
        verbose_name="Método de Pago",
    )
    reference_code = models.CharField(
        max_length=80,
        blank=True,
        verbose_name="Referencia / Confirmación",
    )

    class Meta:
        verbose_name = "Pago / Abono"
        verbose_name_plural = "Pagos / Abonos"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount_usd__gt=0),
                name="payment_amount_usd_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(exchange_rate_applied__gt=0),
                name="payment_exchange_rate_positive",
            ),
        ]

    @classmethod
    def _generate_next_receipt_number(cls) -> str:
        year = timezone.now().year
        prefix = f"REC-{year}-"
        last_payment = (
            cls.objects.select_for_update()
            .filter(receipt_number__startswith=prefix)
            .order_by("-receipt_number")
            .first()
        )
        next_seq = 1
        if last_payment and last_payment.receipt_number:
            try:
                next_seq = int(last_payment.receipt_number.split("-")[-1]) + 1
            except (ValueError, IndexError):
                next_seq = cls.objects.filter(receipt_number__startswith=prefix).count() + 1
        return f"{prefix}{next_seq:05d}"

    @transaction.atomic
    def save(self, *args: Any, **kwargs: Any) -> None:
        locked_order = ProductionOrder.objects.select_for_update().get(pk=self.order_id)

        if locked_order.status == ProductionOrder.OrderStatus.CANCELLED:
            raise DomainRuleError(
                "No se pueden registrar pagos sobre una orden de producción cancelada."
            )

        if self.amount_usd is None or Decimal(str(self.amount_usd)) <= Decimal("0.00"):
            raise DomainRuleError("El monto del abono en USD debe ser mayor a cero.")

        self.amount_usd = quantize_money(self.amount_usd)

        # Freeze exchange rate if not manually supplied
        if self.exchange_rate_applied is None or str(self.exchange_rate_applied).strip() == "":
            latest_rate = ExchangeRate.get_latest_rate("VES")
            if latest_rate is None:
                raise DomainRuleError(
                    "No hay ninguna tasa cambiaria activa registrada para congelar en el pago."
                )
            self.exchange_rate_applied = quantize_rate(latest_rate.rate_to_usd)
        else:
            self.exchange_rate_applied = quantize_rate(self.exchange_rate_applied)
            if self.exchange_rate_applied <= Decimal("0.0000"):
                raise DomainRuleError("La tasa de cambio aplicada debe ser mayor a cero.")

        # Financial ROUND_HALF_UP local currency calculation
        self.amount_local_currency = quantize_money(
            self.amount_usd * self.exchange_rate_applied
        )

        # Validate payment does not exceed pending balance on locked order
        order_total = locked_order.total_amount_usd
        prior_payments_qs = locked_order.payments.all()
        if not self._state.adding:
            prior_payments_qs = prior_payments_qs.exclude(pk=self.pk)

        already_paid = quantize_money(
            sum((p.amount_usd for p in prior_payments_qs), Decimal("0.00"))
        )
        pending_balance = quantize_money(max(Decimal("0.00"), order_total - already_paid))

        if self.amount_usd > pending_balance:
            raise OverpaymentError(
                f"El abono de ${self.amount_usd} USD excede el saldo pendiente "
                f"de la orden {locked_order.code} (${pending_balance} USD)."
            )

        if not self.receipt_number:
            self.receipt_number = self._generate_next_receipt_number()

        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.receipt_number} | {self.order.code} | ${self.amount_usd} USD"
