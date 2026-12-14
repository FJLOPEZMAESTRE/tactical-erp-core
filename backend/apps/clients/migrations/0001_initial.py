# Generated initial migration for apps.clients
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
            name="Client",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("name", models.CharField(max_length=200, verbose_name="Nombre o Razón Social")),
                ("tax_id", models.CharField(db_index=True, max_length=32, unique=True, verbose_name="RIF / Documento Fiscal")),
                ("client_type", models.CharField(choices=[("CORPORATE", "Corporativo / Institucional"), ("INDIVIDUAL", "Individual / Particular")], default="CORPORATE", max_length=20, verbose_name="Tipo de Cliente")),
                ("email", models.EmailField(blank=True, max_length=254, verbose_name="Correo Electrónico")),
                ("phone", models.CharField(blank=True, max_length=40, verbose_name="Teléfono")),
                ("address", models.TextField(blank=True, verbose_name="Dirección Fiscal / Entrega")),
                ("is_active", models.BooleanField(default=True, verbose_name="Activo")),
            ],
            options={
                "verbose_name": "Cliente",
                "verbose_name_plural": "Clientes",
                "ordering": ["name"],
            },
        ),
        migrations.CreateModel(
            name="MeasurementProfile",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True, verbose_name="Fecha de creación")),
                ("updated_at", models.DateTimeField(auto_now=True, verbose_name="Última actualización")),
                ("person_name", models.CharField(max_length=160, verbose_name="Nombre del Operador / Empleado")),
                ("role_or_department", models.CharField(blank=True, max_length=120, verbose_name="Cargo o Departamento")),
                ("standard_size", models.CharField(choices=[("XS", "XS"), ("S", "S"), ("M", "M"), ("L", "L"), ("XL", "XL"), ("XXL", "2XL"), ("3XL", "3XL"), ("CUSTOM", "A Medida Especial")], default="M", max_length=16, verbose_name="Talla Base")),
                ("chest_cm", models.DecimalField(decimal_places=1, max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal("10.0"))], verbose_name="Pecho (cm)")),
                ("waist_cm", models.DecimalField(decimal_places=1, max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal("10.0"))], verbose_name="Cintura (cm)")),
                ("hip_cm", models.DecimalField(decimal_places=1, max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal("10.0"))], verbose_name="Cadera (cm)")),
                ("sleeve_length_cm", models.DecimalField(decimal_places=1, max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal("5.0"))], verbose_name="Largo de Manga (cm)")),
                ("inseam_cm", models.DecimalField(decimal_places=1, max_digits=5, validators=[django.core.validators.MinValueValidator(Decimal("10.0"))], verbose_name="Entrepierna (cm)")),
                ("notes", models.TextField(blank=True, verbose_name="Observaciones de Patronaje")),
                ("client", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="measurement_profiles", to="clients.client", verbose_name="Cliente")),
            ],
            options={
                "verbose_name": "Ficha de Medidas",
                "verbose_name_plural": "Fichas de Medidas",
                "ordering": ["person_name"],
                "constraints": [
                    models.CheckConstraint(
                        condition=models.Q(chest_cm__gt=0)
                        & models.Q(waist_cm__gt=0)
                        & models.Q(hip_cm__gt=0)
                        & models.Q(sleeve_length_cm__gt=0)
                        & models.Q(inseam_cm__gt=0),
                        name="measurement_positive_dimensions_cm",
                    )
                ],
            },
        ),
    ]
