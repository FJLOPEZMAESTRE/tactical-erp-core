"""DRF Serializers for ExchangeRate and Payment."""
from __future__ import annotations

from rest_framework import serializers

from apps.finance.models import ExchangeRate, Payment


class ExchangeRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExchangeRate
        fields = [
            "id",
            "currency_code",
            "rate_to_usd",
            "source",
            "effective_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class PaymentSerializer(serializers.ModelSerializer):
    order_code = serializers.CharField(source="order.code", read_only=True)
    client_name = serializers.CharField(source="order.client.name", read_only=True)
    payment_method_display = serializers.CharField(
        source="get_payment_method_display",
        read_only=True,
    )
    exchange_rate_applied = serializers.DecimalField(
        max_digits=14,
        decimal_places=4,
        required=False,
        allow_null=True,
    )
    order_balance_due_usd = serializers.DecimalField(
        source="order.balance_due_usd",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = Payment
        fields = [
            "id",
            "receipt_number",
            "order",
            "order_code",
            "client_name",
            "amount_usd",
            "exchange_rate_applied",
            "amount_local_currency",
            "payment_method",
            "payment_method_display",
            "reference_code",
            "order_balance_due_usd",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "receipt_number",
            "order_code",
            "client_name",
            "amount_local_currency",
            "payment_method_display",
            "order_balance_due_usd",
            "created_at",
            "updated_at",
        ]
