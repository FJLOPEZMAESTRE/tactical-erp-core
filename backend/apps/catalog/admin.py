from django.contrib import admin

from apps.catalog.models import BillOfMaterials, GarmentTemplate, RawMaterial


class BillOfMaterialsInline(admin.TabularInline):
    model = BillOfMaterials
    extra = 1


@admin.register(RawMaterial)
class RawMaterialAdmin(admin.ModelAdmin):
    list_display = (
        "sku",
        "name",
        "unit",
        "current_stock",
        "minimum_stock",
        "unit_cost_usd",
        "is_low_stock",
    )
    list_filter = ("unit",)
    search_fields = ("sku", "name")


@admin.register(GarmentTemplate)
class GarmentTemplateAdmin(admin.ModelAdmin):
    list_display = ("sku", "name", "base_price_usd", "estimated_material_cost_usd")
    search_fields = ("sku", "name")
    inlines = [BillOfMaterialsInline]
