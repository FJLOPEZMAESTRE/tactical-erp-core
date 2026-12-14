"""URL routing for Clients & Measurements endpoints."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.clients.views import ClientViewSet, MeasurementProfileViewSet

router = DefaultRouter()
router.register(r"clients", ClientViewSet, basename="client")
router.register(r"measurements", MeasurementProfileViewSet, basename="measurement")

urlpatterns = [
    path("", include(router.urls)),
]
