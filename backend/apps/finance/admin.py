from django.contrib import admin

from apps.finance.models import ExchangeRate, Payment


@admin.register(ExchangeRate)
class ExchangeRateAdmin(admin.ModelAdmin):
    list_display = ("currency_code", "rate_to_usd", "source", "effective_at", "created_at")
    list_filter = ("currency_code", "source")


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = (
        "receipt_number",
        "order",
        "amount_usd",
        "exchange_rate_applied",
        "amount_local_currency",
        "payment_method",
        "reference_code",
        "created_at",
    )
    list_filter = ("payment_method",)
    search_fields = ("receipt_number", "reference_code", "order__code", "order__client__name")
    readonly_fields = ("receipt_number", "amount_local_currency")
