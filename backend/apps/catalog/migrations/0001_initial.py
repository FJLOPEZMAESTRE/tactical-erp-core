# Generated initial migration for apps.catalog
from decimal import Decimal
import uuid
import django.core.validators
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = []

    operations = [
        migrations.CreateModel(
            name="RawMaterial",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("sku", models.CharField(db_index=True, max_length=40, unique=True, verbose_name="SKU")),
                ("name", models.CharField(max_length=180, verbose_name="Nombre del Insumo")),
                ("unit", models.CharField(choices=[("M", "Metros (m)"), ("U", "Unidades (u)"), ("S", "Conos (s)")], default="M", max_length=4, verbose_name="Unidad de Medida")),
                ("current_stock", models.DecimalField(decimal_places=3, default=Decimal("0.000"), max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.000"))], verbose_name="Stock Actual")),
                ("minimum_stock", models.DecimalField(decimal_places=3, default=Decimal("0.000"), max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.000"))], verbose_name="Stock Mínimo (Punto de Reorden)")),
                ("unit_cost_usd", models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.00"))], verbose_name="Costo Unitario (USD)")),
            ],
            options={
                "verbose_name": "Materia Prima / Insumo",
                "verbose_name_plural": "Materias Primas / Insumos",
                "ordering": ["sku"],
                "constraints": [
                    models.CheckConstraint(condition=models.Q(current_stock__gte=0), name="raw_material_current_stock_non_negative"),
                    models.CheckConstraint(condition=models.Q(minimum_stock__gte=0), name="raw_material_minimum_stock_non_negative"),
                    models.CheckConstraint(condition=models.Q(unit_cost_usd__gte=0), name="raw_material_unit_cost_non_negative"),
                ],
            },
        ),
        migrations.CreateModel(
            name="GarmentTemplate",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("sku", models.CharField(db_index=True, max_length=40, unique=True, verbose_name="SKU Prenda")),
                ("name", models.CharField(max_length=180, verbose_name="Nombre de la Prenda")),
                ("description", models.TextField(blank=True, verbose_name="Especificación Técnica")),
                ("base_price_usd", models.DecimalField(decimal_places=2, max_digits=12, validators=[django.core.validators.MinValueValidator(Decimal("0.01"))], verbose_name="Precio Base de Venta (USD)")),
            ],
            options={
                "verbose_name": "Plantilla de Prenda",
                "verbose_name_plural": "Plantillas de Prendas",
                "ordering": ["sku"],
            },
        ),
        migrations.CreateModel(
            name="BillOfMaterials",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("quantity_required", models.DecimalField(decimal_places=3, max_digits=10, validators=[django.core.validators.MinValueValidator(Decimal("0.001"))], verbose_name="Cantidad Requerida por Unidad")),
                ("garment", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="bom_items", to="catalog.garmenttemplate", verbose_name="Prenda")),
                ("raw_material", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="bom_usages", to="catalog.rawmaterial", verbose_name="Materia Prima")),
            ],
            options={
                "verbose_name": "Línea de BOM",
                "verbose_name_plural": "Líneas de BOM",
                "ordering": ["raw_material__sku"],
                "constraints": [
                    models.UniqueConstraint(fields=["garment", "raw_material"], name="unique_material_per_garment_bom"),
                    models.CheckConstraint(condition=models.Q(quantity_required__gt=0), name="bom_quantity_required_positive"),
                ],
            },
        ),
        migrations.AddField(
            model_name="garmenttemplate",
            name="materials",
            field=models.ManyToManyField(related_name="garment_templates", through="catalog.BillOfMaterials", to="catalog.rawmaterial", verbose_name="Insumos Requeridos (BOM)"),
        ),
        migrations.AddConstraint(
            model_name="garmenttemplate",
            constraint=models.CheckConstraint(condition=models.Q(base_price_usd__gt=0), name="garment_base_price_positive"),
        ),
    ]
