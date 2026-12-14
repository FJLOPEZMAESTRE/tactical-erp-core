"""Domain models for corporate/individual clients and anthropometric measurements."""
from __future__ import annotations

from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models

from apps.core.models import TimeStampedUUIDModel


class Client(TimeStampedUUIDModel):
    """Corporate or individual customer ordering custom tactical/industrial garments."""

    class ClientType(models.TextChoices):
        CORPORATE = "CORPORATE", "Corporativo / Institucional"
        INDIVIDUAL = "INDIVIDUAL", "Individual / Particular"

    name = models.CharField(max_length=200, verbose_name="Nombre o Razón Social")
    tax_id = models.CharField(
        max_length=32,
        unique=True,
        db_index=True,
        verbose_name="RIF / Documento Fiscal",
    )
    client_type = models.CharField(
        max_length=20,
        choices=ClientType.choices,
        default=ClientType.CORPORATE,
        verbose_name="Tipo de Cliente",
    )
    email = models.EmailField(max_length=254, blank=True, verbose_name="Correo Electrónico")
    phone = models.CharField(max_length=40, blank=True, verbose_name="Teléfono")
    address = models.TextField(blank=True, verbose_name="Dirección Fiscal / Entrega")
    is_active = models.BooleanField(default=True, verbose_name="Activo")

    class Meta:
        verbose_name = "Cliente"
        verbose_name_plural = "Clientes"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.tax_id})"


class MeasurementProfile(TimeStampedUUIDModel):
    """Anthropometric measurement card (in cm) for an operative or employee."""

    class StandardSize(models.TextChoices):
        XS = "XS", "XS"
        S = "S", "S"
        M = "M", "M"
        L = "L", "L"
        XL = "XL", "XL"
        XXL = "XXL", "2XL"
        XXXL = "3XL", "3XL"
        CUSTOM = "CUSTOM", "A Medida Especial"

    client = models.ForeignKey(
        Client,
        on_delete=models.CASCADE,
        related_name="measurement_profiles",
        verbose_name="Cliente",
    )
    person_name = models.CharField(max_length=160, verbose_name="Nombre del Operador / Empleado")
    role_or_department = models.CharField(
        max_length=120,
        blank=True,
        verbose_name="Cargo o Departamento",
    )
    standard_size = models.CharField(
        max_length=16,
        choices=StandardSize.choices,
        default=StandardSize.M,
        verbose_name="Talla Base",
    )
    chest_cm = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("10.0"))],
        verbose_name="Pecho (cm)",
    )
    waist_cm = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("10.0"))],
        verbose_name="Cintura (cm)",
    )
    hip_cm = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("10.0"))],
        verbose_name="Cadera (cm)",
    )
    sleeve_length_cm = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("5.0"))],
        verbose_name="Largo de Manga (cm)",
    )
    inseam_cm = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(Decimal("10.0"))],
        verbose_name="Entrepierna (cm)",
    )
    notes = models.TextField(blank=True, verbose_name="Observaciones de Patronaje")

    class Meta:
        verbose_name = "Ficha de Medidas"
        verbose_name_plural = "Fichas de Medidas"
        ordering = ["person_name"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(chest_cm__gt=0)
                & models.Q(waist_cm__gt=0)
                & models.Q(hip_cm__gt=0)
                & models.Q(sleeve_length_cm__gt=0)
                & models.Q(inseam_cm__gt=0),
                name="measurement_positive_dimensions_cm",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.person_name} [{self.standard_size}] - {self.client.name}"
