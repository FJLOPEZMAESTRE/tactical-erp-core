"""URL routing for Catalog endpoints (/materials/ and /garments/)."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.catalog.views import GarmentTemplateViewSet, RawMaterialViewSet

router = DefaultRouter()
router.register(r"materials", RawMaterialViewSet, basename="material")
router.register(r"garments", GarmentTemplateViewSet, basename="garment")

urlpatterns = [
    path("", include(router.urls)),
]
