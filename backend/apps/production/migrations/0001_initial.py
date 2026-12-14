# Generated initial migration for apps.production
from decimal import Decimal
import uuid
from django.conf import settings
import django.core.validators
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("clients", "0001_initial"),
        ("catalog", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="ProductionOrder",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("code", models.CharField(blank=True, db_index=True, max_length=24, unique=True, verbose_name="Código de Orden")),
                ("status", models.CharField(choices=[("DRAFT", "Borrador"), ("QUOTED", "Cotizada"), ("IN_CUTTING", "En Corte"), ("EMBROIDERY", "En Bordado / Estampado"), ("ASSEMBLY", "En Confección / Ensamble"), ("QUALITY_CONTROL", "Control de Calidad"), ("DELIVERED", "Entregada"), ("CANCELLED", "Cancelada")], db_index=True, default="DRAFT", max_length=24, verbose_name="Estado de Producción")),
                ("due_date", models.DateField(blank=True, null=True, verbose_name="Fecha Compromiso de Entrega")),
                ("notes", models.TextField(blank=True, verbose_name="Instrucciones Operativas")),
                ("stock_deducted", models.BooleanField(default=False, verbose_name="Inventario Descontado")),
                ("client", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="orders", to="clients.client", verbose_name="Cliente")),
            ],
            options={
                "verbose_name": "Orden de Producción",
                "verbose_name_plural": "Órdenes de Producción",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="ProductionOrderItem",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("quantity", models.PositiveIntegerField(default=1, validators=[django.core.validators.MinValueValidator(1)], verbose_name="Cantidad")),
                ("unit_price_usd", models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.01"))], verbose_name="Precio Unitario Acordado (USD)")),
                ("customization_notes", models.TextField(blank=True, verbose_name="Personalización (Bordados, Logos, Cintas Reflectivas)")),
                ("garment_template", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="order_items", to="catalog.garmenttemplate", verbose_name="Prenda Base")),
                ("measurement_profile", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="order_items", to="clients.measurementprofile", verbose_name="Ficha de Medidas (Opcional)")),
                ("order", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="items", to="production.productionorder", verbose_name="Orden de Producción")),
            ],
            options={
                "verbose_name": "Ítem de Orden de Producción",
                "verbose_name_plural": "Ítems de Orden de Producción",
                "ordering": ["created_at"],
                "constraints": [
                    models.CheckConstraint(condition=models.Q(quantity__gte=1), name="order_item_quantity_at_least_one"),
                    models.CheckConstraint(condition=models.Q(unit_price_usd__gt=0), name="order_item_unit_price_positive"),
                ],
            },
        ),
        migrations.CreateModel(
            name="OrderStatusLog",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("from_status", models.CharField(choices=[("DRAFT", "Borrador"), ("QUOTED", "Cotizada"), ("IN_CUTTING", "En Corte"), ("EMBROIDERY", "En Bordado / Estampado"), ("ASSEMBLY", "En Confección / Ensamble"), ("QUALITY_CONTROL", "Control de Calidad"), ("DELIVERED", "Entregada"), ("CANCELLED", "Cancelada")], max_length=24, verbose_name="Estado Anterior")),
                ("to_status", models.CharField(choices=[("DRAFT", "Borrador"), ("QUOTED", "Cotizada"), ("IN_CUTTING", "En Corte"), ("EMBROIDERY", "En Bordado / Estampado"), ("ASSEMBLY", "En Confección / Ensamble"), ("QUALITY_CONTROL", "Control de Calidad"), ("DELIVERED", "Entregada"), ("CANCELLED", "Cancelada")], max_length=24, verbose_name="Nuevo Estado")),
                ("comment", models.TextField(blank=True, verbose_name="Comentario de Auditoría")),
                ("changed_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="production_status_changes", to=settings.AUTH_USER_MODEL, verbose_name="Usuario Responsable")),
                ("order", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="status_logs", to="production.productionorder", verbose_name="Orden de Producción")),
            ],
            options={
                "verbose_name": "Log de Estado de Orden",
                "verbose_name_plural": "Logs de Estado de Órdenes",
                "ordering": ["created_at"],
            },
        ),
    ]
