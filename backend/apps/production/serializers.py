"""DRF Serializers for ProductionOrder, items, status transitions, and immutable logs."""
from __future__ import annotations

from typing import Any

from django.db import transaction
from rest_framework import serializers

from apps.core.exceptions import DomainRuleError
from apps.production.models import OrderStatusLog, ProductionOrder, ProductionOrderItem


class ProductionOrderItemSerializer(serializers.ModelSerializer):
    garment_sku = serializers.CharField(source="garment_template.sku", read_only=True)
    garment_name = serializers.CharField(source="garment_template.name", read_only=True)
    measurement_person_name = serializers.CharField(
        source="measurement_profile.person_name",
        read_only=True,
        default=None,
    )
    measurement_size = serializers.CharField(
        source="measurement_profile.standard_size",
        read_only=True,
        default=None,
    )
    unit_price_usd = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
    )
    line_total_usd = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = ProductionOrderItem
        fields = [
            "id",
            "garment_template",
            "garment_sku",
            "garment_name",
            "measurement_profile",
            "measurement_person_name",
            "measurement_size",
            "quantity",
            "unit_price_usd",
            "line_total_usd",
            "customization_notes",
        ]
        read_only_fields = [
            "id",
            "garment_sku",
            "garment_name",
            "measurement_person_name",
            "measurement_size",
            "line_total_usd",
        ]


class OrderStatusLogSerializer(serializers.ModelSerializer):
    changed_by_username = serializers.CharField(
        source="changed_by.username",
        read_only=True,
        default="sistema",
    )

    class Meta:
        model = OrderStatusLog
        fields = [
            "id",
            "from_status",
            "to_status",
            "changed_by",
            "changed_by_username",
            "comment",
            "created_at",
        ]
        read_only_fields = fields


class OrderTransitionInputSerializer(serializers.Serializer):
    to_status = serializers.ChoiceField(
        choices=ProductionOrder.OrderStatus.choices,
        help_text="Estado destino permitido por la máquina de estados.",
    )
    comment = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        help_text="Nota operativa o justificación registrada en el log inmutable.",
    )


class ProductionOrderSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    client_tax_id = serializers.CharField(source="client.tax_id", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    items = ProductionOrderItemSerializer(many=True, required=False)
    status_logs = OrderStatusLogSerializer(many=True, read_only=True)

    total_amount_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    total_paid_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance_due_usd = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    payment_status = serializers.CharField(read_only=True)
    allowed_next_statuses = serializers.ListField(
        child=serializers.CharField(),
        read_only=True,
    )

    class Meta:
        model = ProductionOrder
        fields = [
            "id",
            "code",
            "client",
            "client_name",
            "client_tax_id",
            "status",
            "status_display",
            "due_date",
            "notes",
            "stock_deducted",
            "total_amount_usd",
            "total_paid_usd",
            "balance_due_usd",
            "payment_status",
            "allowed_next_statuses",
            "items",
            "status_logs",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "code",
            "status",
            "status_display",
            "stock_deducted",
            "total_amount_usd",
            "total_paid_usd",
            "balance_due_usd",
            "payment_status",
            "allowed_next_statuses",
            "status_logs",
            "created_at",
            "updated_at",
        ]

    @transaction.atomic
    def create(self, validated_data: dict[str, Any]) -> ProductionOrder:
        items_data = validated_data.pop("items", [])
        order = ProductionOrder.objects.create(**validated_data)
        for item_payload in items_data:
            garment = item_payload["garment_template"]
            if "unit_price_usd" not in item_payload or item_payload["unit_price_usd"] is None:
                item_payload["unit_price_usd"] = garment.base_price_usd
            ProductionOrderItem.objects.create(order=order, **item_payload)
        return order

    @transaction.atomic
    def update(
        self,
        instance: ProductionOrder,
        validated_data: dict[str, Any],
    ) -> ProductionOrder:
        items_data = validated_data.pop("items", None)

        if items_data is not None and instance.stock_deducted:
            raise DomainRuleError(
                "No se pueden modificar los ítems de una orden cuyo inventario ya fue descontado en corte."
            )

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if items_data is not None:
            instance.items.all().delete()
            for item_payload in items_data:
                garment = item_payload["garment_template"]
                if "unit_price_usd" not in item_payload or item_payload["unit_price_usd"] is None:
                    item_payload["unit_price_usd"] = garment.base_price_usd
                ProductionOrderItem.objects.create(order=instance, **item_payload)

        return instance
