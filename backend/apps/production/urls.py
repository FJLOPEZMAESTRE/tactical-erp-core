"""URL routing for Production Orders (/orders/)."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.production.views import ProductionOrderViewSet

router = DefaultRouter()
router.register(r"orders", ProductionOrderViewSet, basename="order")

urlpatterns = [
    path("", include(router.urls)),
]
