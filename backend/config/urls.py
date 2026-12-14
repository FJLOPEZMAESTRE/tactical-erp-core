"""Root URL Configuration for Tactical ERP Core."""
from __future__ import annotations

from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def healthcheck_view(_request):
    """Lightweight operational readiness probe."""
    return JsonResponse(
        {
            "service": "tactical-erp-core",
            "status": "ok",
            "version": "1.0.0",
        }
    )


urlpatterns = [
    path("health/", healthcheck_view, name="healthcheck"),
    path("admin/", admin.site.urls),
    # OpenAPI 3 Schema & Interactive Docs
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
    # Domain REST API v1
    path("api/v1/", include("apps.clients.urls")),
    path("api/v1/", include("apps.catalog.urls")),
    path("api/v1/", include("apps.production.urls")),
    path("api/v1/", include("apps.finance.urls")),
]
