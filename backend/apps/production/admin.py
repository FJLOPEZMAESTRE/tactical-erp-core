from django.contrib import admin

from apps.production.models import OrderStatusLog, ProductionOrder, ProductionOrderItem


class ProductionOrderItemInline(admin.TabularInline):
    model = ProductionOrderItem
    extra = 1


class OrderStatusLogInline(admin.TabularInline):
    model = OrderStatusLog
    extra = 0
    readonly_fields = ("from_status", "to_status", "changed_by", "comment", "created_at")
    can_delete = False


@admin.register(ProductionOrder)
class ProductionOrderAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "client",
        "status",
        "due_date",
        "stock_deducted",
        "total_amount_usd",
        "balance_due_usd",
        "payment_status",
    )
    list_filter = ("status", "stock_deducted")
    search_fields = ("code", "client__name", "client__tax_id")
    readonly_fields = ("code", "stock_deducted")
    inlines = [ProductionOrderItemInline, OrderStatusLogInline]
