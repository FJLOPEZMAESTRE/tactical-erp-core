"""Shared pytest fixtures for domain unit tests and DRF API integration tests."""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.catalog.models import BillOfMaterials, GarmentTemplate, RawMaterial
from apps.clients.models import Client, MeasurementProfile
from apps.finance.models import ExchangeRate
from apps.production.models import ProductionOrder, ProductionOrderItem


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def active_exchange_rate(db) -> ExchangeRate:
    return ExchangeRate.objects.create(
        currency_code="VES",
        rate_to_usd=Decimal("52.4500"),
        source=ExchangeRate.RateSource.BCV,
        effective_at=timezone.now(),
    )


@pytest.fixture
def corporate_client(db) -> Client:
    return Client.objects.create(
        name="Corporación Táctica Centinela C.A.",
        tax_id="J-40123987-1",
        client_type=Client.ClientType.CORPORATE,
        email="operaciones@centinela.test",
        phone="+58 212-555-0199",
        address="Parque Industrial Este, Caracas",
    )


@pytest.fixture
def operator_profile(corporate_client: Client) -> MeasurementProfile:
    return MeasurementProfile.objects.create(
        client=corporate_client,
        person_name="Sgto. Andrés Morales",
        role_or_department="Respuesta Inmediata",
        standard_size=MeasurementProfile.StandardSize.L,
        chest_cm=Decimal("105.0"),
        waist_cm=Decimal("90.0"),
        hip_cm=Decimal("102.0"),
        sleeve_length_cm=Decimal("64.0"),
        inseam_cm=Decimal("80.5"),
    )


@pytest.fixture
def raw_materials(db) -> dict[str, RawMaterial]:
    ripstop = RawMaterial.objects.create(
        sku="MAT-RIPSTOP-01",
        name="Tela Ripstop Táctica Negra",
        unit=RawMaterial.MeasureUnit.METERS,
        current_stock=Decimal("20.000"),
        minimum_stock=Decimal("5.000"),
        unit_cost_usd=Decimal("7.50"),
    )
    thread = RawMaterial.objects.create(
        sku="MAT-THREAD-01",
        name="Hilo Alta Tenacidad Tex-60",
        unit=RawMaterial.MeasureUnit.SPOOLS,
        current_stock=Decimal("10.000"),
        minimum_stock=Decimal("3.000"),
        unit_cost_usd=Decimal("3.00"),
    )
    critical_velcro = RawMaterial.objects.create(
        sku="MAT-VELCRO-LOW",
        name="Velcro Militar 5cm",
        unit=RawMaterial.MeasureUnit.METERS,
        current_stock=Decimal("2.000"),
        minimum_stock=Decimal("5.000"),
        unit_cost_usd=Decimal("2.20"),
    )
    return {
        "ripstop": ripstop,
        "thread": thread,
        "velcro": critical_velcro,
    }


@pytest.fixture
def tactical_shirt(raw_materials: dict[str, RawMaterial]) -> GarmentTemplate:
    garment = GarmentTemplate.objects.create(
        sku="SHIRT-TAC-PRO",
        name="Camisa Táctica Pro",
        description="Camisa operativa manga larga",
        base_price_usd=Decimal("50.00"),
    )
    # 1 shirt requires 2.000 m of ripstop and 0.500 spools of thread
    BillOfMaterials.objects.create(
        garment=garment,
        raw_material=raw_materials["ripstop"],
        quantity_required=Decimal("2.000"),
    )
    BillOfMaterials.objects.create(
        garment=garment,
        raw_material=raw_materials["thread"],
        quantity_required=Decimal("0.500"),
    )
    return garment


@pytest.fixture
def draft_order(
    corporate_client: Client,
    operator_profile: MeasurementProfile,
    tactical_shirt: GarmentTemplate,
) -> ProductionOrder:
    order = ProductionOrder.objects.create(
        client=corporate_client,
        due_date=(timezone.now() + timedelta(days=14)).date(),
        notes="Orden de prueba automatizada",
    )
    # 4 units * $50.00 = $200.00 USD total; requires 8.000 m ripstop and 2.000 spools thread
    ProductionOrderItem.objects.create(
        order=order,
        garment_template=tactical_shirt,
        measurement_profile=operator_profile,
        quantity=4,
        unit_price_usd=Decimal("50.00"),
        customization_notes="Bordado frontal institucional",
    )
    return order
