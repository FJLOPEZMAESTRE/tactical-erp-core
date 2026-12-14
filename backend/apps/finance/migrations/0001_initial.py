# Generated initial migration for apps.finance
from decimal import Decimal
import uuid
import django.core.validators
import django.db.models.deletion
import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("production", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="ExchangeRate",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("currency_code", models.CharField(db_index=True, default="VES", max_length=3, verbose_name="Código de Moneda")),
                ("rate_to_usd", models.DecimalField(decimal_places=4, max_digits=14, validators=[django.core.validators.MinValueValidator(Decimal("0.0001"))], verbose_name="Tasa por 1 USD")),
                ("source", models.CharField(choices=[("BCV", "Banco Central de Venezuela (BCV)"), ("Manual", "Tasa Manual / Operativa")], default="BCV", max_length=20, verbose_name="Fuente")),
                ("effective_at", models.DateTimeField(db_index=True, default=django.utils.timezone.now, verbose_name="Fecha de Vigencia")),
            ],
            options={
                "verbose_name": "Tasa de Cambio",
                "verbose_name_plural": "Tasas de Cambio",
                "ordering": ["-effective_at", "-created_at"],
                "constraints": [
                    models.CheckConstraint(condition=models.Q(rate_to_usd__gt=0), name="exchange_rate_positive"),
                ],
            },
        ),
        migrations.CreateModel(
            name="Payment",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("receipt_number", models.CharField(blank=True, db_index=True, max_length=24, unique=True, verbose_name="Número de Recibo")),
                ("amount_usd", models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.01"))], verbose_name="Monto Abonado (USD)")),
                ("exchange_rate_applied", models.DecimalField(blank=True, decimal_places=4, max_digits=14, verbose_name="Tasa Cambiaria Congelada (VES/USD)")),
                ("amount_local_currency", models.DecimalField(blank=True, decimal_places=2, max_digits=16, verbose_name="Equivalente en Moneda Local (VES)")),
                ("payment_method", models.CharField(choices=[("ZELLE", "Zelle (USD)"), ("CASH_USD", "Efectivo Divisas (USD)"), ("WIRE_TRANSFER", "Transferencia Bancaria"), ("MOBILE_PAYMENT", "Pago Móvil Interbancario")], default="ZELLE", max_length=24, verbose_name="Método de Pago")),
                ("reference_code", models.CharField(blank=True, max_length=80, verbose_name="Referencia / Confirmación")),
                ("order", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="payments", to="production.productionorder", verbose_name="Orden de Producción")),
            ],
            options={
                "verbose_name": "Pago / Abono",
                "verbose_name_plural": "Pagos / Abonos",
                "ordering": ["-created_at"],
                "constraints": [
                    models.CheckConstraint(condition=models.Q(amount_usd__gt=0), name="payment_amount_usd_positive"),
                    models.CheckConstraint(condition=models.Q(exchange_rate_applied__gt=0), name="payment_exchange_rate_positive"),
                ],
            },
        ),
    ]
