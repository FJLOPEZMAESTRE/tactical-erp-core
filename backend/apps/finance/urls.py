"""URL routing for Finance endpoints (/exchange-rates/ and /payments/)."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.finance.views import ExchangeRateViewSet, PaymentViewSet

router = DefaultRouter()
router.register(r"exchange-rates", ExchangeRateViewSet, basename="exchange-rate")
router.register(r"payments", PaymentViewSet, basename="payment")

urlpatterns = [
    path("", include(router.urls)),
]
