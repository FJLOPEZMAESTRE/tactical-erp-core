"""DRF Serializers for RawMaterial, GarmentTemplate, and nested BillOfMaterials."""
from __future__ import annotations

from typing import Any

from django.db import transaction
from rest_framework import serializers

from apps.catalog.models import BillOfMaterials, GarmentTemplate, RawMaterial


class RawMaterialSerializer(serializers.ModelSerializer):
    is_low_stock = serializers.BooleanField(read_only=True)
    unit_display = serializers.CharField(source="get_unit_display", read_only=True)

    class Meta:
        model = RawMaterial
        fields = [
            "id",
            "sku",
            "name",
            "unit",
            "unit_display",
            "current_stock",
            "minimum_stock",
            "unit_cost_usd",
            "is_low_stock",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_low_stock", "unit_display", "created_at", "updated_at"]


class BillOfMaterialsItemSerializer(serializers.ModelSerializer):
    raw_material_sku = serializers.CharField(source="raw_material.sku", read_only=True)
    raw_material_name = serializers.CharField(source="raw_material.name", read_only=True)
    raw_material_unit = serializers.CharField(source="raw_material.unit", read_only=True)
    unit_cost_usd = serializers.DecimalField(
        source="raw_material.unit_cost_usd",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = BillOfMaterials
        fields = [
            "id",
            "raw_material",
            "raw_material_sku",
            "raw_material_name",
            "raw_material_unit",
            "unit_cost_usd",
            "quantity_required",
        ]
        read_only_fields = [
            "id",
            "raw_material_sku",
            "raw_material_name",
            "raw_material_unit",
            "unit_cost_usd",
        ]


class GarmentTemplateSerializer(serializers.ModelSerializer):
    bom_items = BillOfMaterialsItemSerializer(many=True, required=False)
    estimated_material_cost_usd = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = GarmentTemplate
        fields = [
            "id",
            "sku",
            "name",
            "description",
            "base_price_usd",
            "estimated_material_cost_usd",
            "bom_items",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "estimated_material_cost_usd",
            "created_at",
            "updated_at",
        ]

    def validate_bom_items(self, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        seen_materials = set()
        for item in items:
            material = item["raw_material"]
            if material.pk in seen_materials:
                raise serializers.ValidationError(
                    f"El insumo {material.sku} está duplicado en el BOM de la prenda."
                )
            seen_materials.add(material.pk)
        return items

    @transaction.atomic
    def create(self, validated_data: dict[str, Any]) -> GarmentTemplate:
        bom_data = validated_data.pop("bom_items", [])
        garment = GarmentTemplate.objects.create(**validated_data)
        for item in bom_data:
            BillOfMaterials.objects.create(garment=garment, **item)
        return garment

    @transaction.atomic
    def update(
        self,
        instance: GarmentTemplate,
        validated_data: dict[str, Any],
    ) -> GarmentTemplate:
        bom_data = validated_data.pop("bom_items", None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if bom_data is not None:
            instance.bom_items.all().delete()
            for item in bom_data:
                BillOfMaterials.objects.create(garment=instance, **item)
        return instance
