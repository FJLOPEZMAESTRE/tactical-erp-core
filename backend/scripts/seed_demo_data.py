"""
Idempotent seed script for Tactical ERP Core.
Run via:
    python manage.py runscript seed_demo_data
or directly:
    python scripts/seed_demo_data.py
"""
from __future__ import annotations

import os
import sys
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

if __name__ == "__main__":
    BACKEND_ROOT = Path(__file__).resolve().parent.parent
    sys.path.insert(0, str(BACKEND_ROOT))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    import django

    django.setup()

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from apps.catalog.models import BillOfMaterials, GarmentTemplate, RawMaterial
from apps.clients.models import Client, MeasurementProfile
from apps.finance.models import ExchangeRate, Payment
from apps.production.models import ProductionOrder, ProductionOrderItem


@transaction.atomic
def run() -> None:
    """Populates realistic, anonymized demo data idempotently."""
    User = get_user_model()
    admin_user, created_admin = User.objects.get_or_create(
        username="admin",
        defaults={
            "email": "admin@tactical-erp.local",
            "is_staff": True,
            "is_superuser": True,
        },
    )
    if created_admin:
        admin_user.set_password("TacticalAdmin2026!")
        admin_user.save()

    now = timezone.now()

    # 1. Exchange Rates (Historical + Active BCV Rate)
    ExchangeRate.objects.update_or_create(
        currency_code="VES",
        source=ExchangeRate.RateSource.BCV,
        rate_to_usd=Decimal("51.8000"),
        defaults={"effective_at": now - timedelta(days=5)},
    )
    latest_rate, _ = ExchangeRate.objects.update_or_create(
        currency_code="VES",
        source=ExchangeRate.RateSource.BCV,
        rate_to_usd=Decimal("52.4500"),
        defaults={"effective_at": now},
    )

    # 2. Five Raw Materials (with VEL-TAC-ODG intentionally in critical low stock)
    materials_spec = [
        {
            "sku": "TEL-RIPSTOP-NVY",
            "name": "Tela Ripstop Antidesgarro 65/35 Azul Marino",
            "unit": RawMaterial.MeasureUnit.METERS,
            "current_stock": Decimal("320.000"),
            "minimum_stock": Decimal("80.000"),
            "unit_cost_usd": Decimal("6.80"),
        },
        {
            "sku": "TEL-GABARD-KHK",
            "name": "Gabardina Industrial Ignífuga 8oz Khaki",
            "unit": RawMaterial.MeasureUnit.METERS,
            "current_stock": Decimal("240.000"),
            "minimum_stock": Decimal("60.000"),
            "unit_cost_usd": Decimal("8.25"),
        },
        {
            "sku": "HIL-POLY-BLK",
            "name": "Hilo Poliéster Alta Tenacidad Tex-60 Negro",
            "unit": RawMaterial.MeasureUnit.SPOOLS,
            "current_stock": Decimal("75.000"),
            "minimum_stock": Decimal("20.000"),
            "unit_cost_usd": Decimal("3.40"),
        },
        {
            "sku": "CIE-YKK-TAC20",
            "name": "Cierre Metálico Reforzado YKK 20cm Latón",
            "unit": RawMaterial.MeasureUnit.UNITS,
            "current_stock": Decimal("190.000"),
            "minimum_stock": Decimal("50.000"),
            "unit_cost_usd": Decimal("1.95"),
        },
        {
            "sku": "VEL-TAC-ODG",
            "name": "Velcro Grado Militar 5cm Verde Oliva (CRÍTICO)",
            "unit": RawMaterial.MeasureUnit.METERS,
            "current_stock": Decimal("14.500"),
            "minimum_stock": Decimal("30.000"),
            "unit_cost_usd": Decimal("2.10"),
        },
    ]

    materials_by_sku: dict[str, RawMaterial] = {}
    for spec in materials_spec:
        mat, _ = RawMaterial.objects.get_or_create(
            sku=spec["sku"],
            defaults=spec,
        )
        materials_by_sku[mat.sku] = mat

    # 3. Three Garment Templates with BOM
    garments_spec = [
        {
            "sku": "GAR-TAC-SHIRT",
            "name": "Camisa Táctica Operativa Ripstop Manga Larga",
            "description": "Camisa táctica con bolsillos ocultos portadocumentos, charreteras y porta-parches.",
            "base_price_usd": Decimal("42.00"),
            "bom": [
                ("TEL-RIPSTOP-NVY", Decimal("1.850")),
                ("HIL-POLY-BLK", Decimal("0.250")),
                ("VEL-TAC-ODG", Decimal("0.300")),
            ],
        },
        {
            "sku": "GAR-TAC-PANT",
            "name": "Pantalón Cargo Táctico 8 Bolsillos Reforzado",
            "description": "Pantalón táctico con refuerzo doble en rodillas y entrepierna, cierre YKK.",
            "base_price_usd": Decimal("48.50"),
            "bom": [
                ("TEL-RIPSTOP-NVY", Decimal("1.650")),
                ("HIL-POLY-BLK", Decimal("0.300")),
                ("CIE-YKK-TAC20", Decimal("1.000")),
            ],
        },
        {
            "sku": "GAR-IND-COVER",
            "name": "Braga Industrial Petrolera con Cinta Reflectiva",
            "description": "Overol enterizo industrial de gabardina pesada para planta y mantenimiento.",
            "base_price_usd": Decimal("74.00"),
            "bom": [
                ("TEL-GABARD-KHK", Decimal("3.200")),
                ("HIL-POLY-BLK", Decimal("0.500")),
                ("CIE-YKK-TAC20", Decimal("2.000")),
            ],
        },
    ]

    garments_by_sku: dict[str, GarmentTemplate] = {}
    for g_spec in garments_spec:
        bom_entries = g_spec["bom"]
        garment, _ = GarmentTemplate.objects.update_or_create(
            sku=g_spec["sku"],
            defaults={
                "name": g_spec["name"],
                "description": g_spec["description"],
                "base_price_usd": g_spec["base_price_usd"],
            },
        )
        for mat_sku, qty in bom_entries:
            BillOfMaterials.objects.update_or_create(
                garment=garment,
                raw_material=materials_by_sku[mat_sku],
                defaults={"quantity_required": qty},
            )
        garments_by_sku[garment.sku] = garment

    # 4. Two Corporate Clients + Anthropometric Measurement Profiles
    client_alpha, _ = Client.objects.update_or_create(
        tax_id="J-30984512-7",
        defaults={
            "name": "Seguridad Integral Escudo Norte C.A.",
            "client_type": Client.ClientType.CORPORATE,
            "email": "compras@escudonorte-demo.com",
            "phone": "+58 241-871-4410",
            "address": "Av. Henry Ford, Centro Empresarial Sur, Nave B-4, Valencia",
            "is_active": True,
        },
    )
    client_bravo, _ = Client.objects.update_or_create(
        tax_id="J-40511289-3",
        defaults={
            "name": "Servicios Petroquímicos Orinoco S.A.",
            "client_type": Client.ClientType.CORPORATE,
            "email": "logistica.hse@petroorinoco-demo.com",
            "phone": "+58 281-265-8090",
            "address": "Complejo Industrial Criogénico, Sector Puerto, Barcelona",
            "is_active": True,
        },
    )

    profile_1, _ = MeasurementProfile.objects.update_or_create(
        client=client_alpha,
        person_name="Cap. Carlos Mendoza (Demo)",
        defaults={
            "role_or_department": "Supervisor de Operaciones Tácticas",
            "standard_size": MeasurementProfile.StandardSize.L,
            "chest_cm": Decimal("106.5"),
            "waist_cm": Decimal("92.0"),
            "hip_cm": Decimal("103.0"),
            "sleeve_length_cm": Decimal("64.5"),
            "inseam_cm": Decimal("81.0"),
            "notes": "Hombro derecho +1.0 cm de holgura para funda de radio.",
        },
    )
    profile_2, _ = MeasurementProfile.objects.update_or_create(
        client=client_alpha,
        person_name="Ofic. Elena Rivas (Demo)",
        defaults={
            "role_or_department": "Patrullaje Motorizado",
            "standard_size": MeasurementProfile.StandardSize.M,
            "chest_cm": Decimal("95.0"),
            "waist_cm": Decimal("78.5"),
            "hip_cm": Decimal("98.0"),
            "sleeve_length_cm": Decimal("60.0"),
            "inseam_cm": Decimal("77.5"),
            "notes": "Refuerzo adicional en rodilla interna.",
        },
    )
    profile_3, _ = MeasurementProfile.objects.update_or_create(
        client=client_bravo,
        person_name="Ing. Roberto Silva (Demo)",
        defaults={
            "role_or_department": "Seguridad Industrial HSE",
            "standard_size": MeasurementProfile.StandardSize.XL,
            "chest_cm": Decimal("114.0"),
            "waist_cm": Decimal("101.0"),
            "hip_cm": Decimal("110.5"),
            "sleeve_length_cm": Decimal("66.0"),
            "inseam_cm": Decimal("83.0"),
            "notes": "Bordar grupo sanguíneo O+ en solapa izquierda.",
        },
    )

    # 5. Three Production Orders in Distinct States + Fractional Payments (Idempotent)
    if not ProductionOrder.objects.exists():
        # Order 1: Advanced to ASSEMBLY (stock deducted at IN_CUTTING) + 50% Partial Payment
        order_1 = ProductionOrder.objects.create(
            client=client_alpha,
            due_date=(now + timedelta(days=10)).date(),
            notes="Dotación trimestral Escudo Norte — bordado institucional alta densidad.",
        )
        ProductionOrderItem.objects.create(
            order=order_1,
            garment_template=garments_by_sku["GAR-TAC-SHIRT"],
            measurement_profile=profile_1,
            quantity=10,
            unit_price_usd=Decimal("42.00"),
            customization_notes="Parche Velcro frontal + apellido bordado en pecho derecho.",
        )
        ProductionOrderItem.objects.create(
            order=order_1,
            garment_template=garments_by_sku["GAR-TAC-PANT"],
            measurement_profile=profile_2,
            quantity=10,
            unit_price_usd=Decimal("48.50"),
            customization_notes="Basta reforzada para bota táctica caña alta.",
        )
        order_1.transition_to(
            ProductionOrder.OrderStatus.QUOTED,
            user=admin_user,
            comment="Cotización enviada y aprobada por gerencia de compras.",
        )
        order_1.transition_to(
            ProductionOrder.OrderStatus.IN_CUTTING,
            user=admin_user,
            comment="Anticipo recibido; explosión BOM verificada y corte iniciado.",
        )
        order_1.transition_to(
            ProductionOrder.OrderStatus.EMBROIDERY,
            user=admin_user,
            comment="Piezas delanteras enviadas a cabezales Tajima de 12 agujas.",
        )
        order_1.transition_to(
            ProductionOrder.OrderStatus.ASSEMBLY,
            user=admin_user,
            comment="Bordados aprobados; ingreso a línea de costura plana y cerradora.",
        )
        Payment.objects.create(
            order=order_1,
            amount_usd=Decimal("452.50"),
            payment_method=Payment.PaymentMethod.ZELLE,
            reference_code="ZLL-99482011",
        )

        # Order 2: QUOTED with initial fractional deposit in local currency wire transfer
        order_2 = ProductionOrder.objects.create(
            client=client_bravo,
            due_date=(now + timedelta(days=18)).date(),
            notes="Lote HSE Planta Criogénica — cintas reflectivas 3M 2 pulgadas.",
        )
        ProductionOrderItem.objects.create(
            order=order_2,
            garment_template=garments_by_sku["GAR-IND-COVER"],
            measurement_profile=profile_3,
            quantity=15,
            unit_price_usd=Decimal("74.00"),
            customization_notes="Logo corporativo espalda + cinta reflectiva gris plata.",
        )
        order_2.transition_to(
            ProductionOrder.OrderStatus.QUOTED,
            user=admin_user,
            comment="Propuesta formal remitida a licitación HSE.",
        )
        Payment.objects.create(
            order=order_2,
            amount_usd=Decimal("350.00"),
            payment_method=Payment.PaymentMethod.WIRE_TRANSFER,
            reference_code="TRF-BCV-00781234",
        )

        # Order 3: DRAFT pending final measurement confirmation
        order_3 = ProductionOrder.objects.create(
            client=client_alpha,
            due_date=(now + timedelta(days=25)).date(),
            notes="Reposición unidad motorizada — pendiente validación de 2 tallas nuevas.",
        )
        ProductionOrderItem.objects.create(
            order=order_3,
            garment_template=garments_by_sku["GAR-TAC-SHIRT"],
            measurement_profile=profile_2,
            quantity=6,
            unit_price_usd=Decimal("42.00"),
            customization_notes="Manga larga con refuerzo antidesgaste en codos.",
        )

    print(
        f"[SEED OK] Tactical ERP Core listo | "
        f"Tasa vigente: 1 USD = {latest_rate.rate_to_usd} VES | "
        f"Insumos: {RawMaterial.objects.count()} | "
        f"Prendas: {GarmentTemplate.objects.count()} | "
        f"Clientes: {Client.objects.count()} | "
        f"Órdenes: {ProductionOrder.objects.count()} | "
        f"Pagos: {Payment.objects.count()}"
    )


if __name__ == "__main__":
    run()
