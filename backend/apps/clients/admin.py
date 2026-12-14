from django.contrib import admin

from apps.clients.models import Client, MeasurementProfile


class MeasurementProfileInline(admin.TabularInline):
    model = MeasurementProfile
    extra = 0


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ("name", "tax_id", "client_type", "email", "phone", "is_active", "created_at")
    list_filter = ("client_type", "is_active")
    search_fields = ("name", "tax_id", "email")
    inlines = [MeasurementProfileInline]


@admin.register(MeasurementProfile)
class MeasurementProfileAdmin(admin.ModelAdmin):
    list_display = (
        "person_name",
        "client",
        "role_or_department",
        "standard_size",
        "chest_cm",
        "waist_cm",
        "inseam_cm",
    )
    list_filter = ("standard_size", "client")
    search_fields = ("person_name", "role_or_department", "client__name")
