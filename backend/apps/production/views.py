"""API ViewSet for ProductionOrder including state transitions and WeasyPrint Quote PDF."""
from __future__ import annotations

from decimal import Decimal

from django.conf import settings
from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.core.utils import quantize_money, render_pdf_response
from apps.finance.models import ExchangeRate
from apps.production.models import ProductionOrder
from apps.production.serializers import (
    OrderTransitionInputSerializer,
    ProductionOrderSerializer,
)


@extend_schema_view(
    list=extend_schema(tags=["Production Orders"], summary="Listar órdenes de producción con saldos calculados"),
    retrieve=extend_schema(tags=["Production Orders"], summary="Obtener detalle completo de orden, ítems y bitácora"),
    create=extend_schema(tags=["Production Orders"], summary="Crear nueva orden de producción con ítems anidados"),
    update=extend_schema(tags=["Production Orders"], summary="Actualizar orden de producción"),
    partial_update=extend_schema(tags=["Production Orders"], summary="Actualizar parcialmente orden de producción"),
    destroy=extend_schema(tags=["Production Orders"], summary="Eliminar orden en borrador"),
)
class ProductionOrderViewSet(viewsets.ModelViewSet):
    queryset = (
        ProductionOrder.objects.select_related("client")
        .prefetch_related(
            "items__garment_template",
            "items__measurement_profile",
            "status_logs__changed_by",
            "payments",
        )
        .all()
    )
    serializer_class = ProductionOrderSerializer
    filterset_fields = ["status", "client", "stock_deducted"]
    search_fields = ["code", "client__name", "client__tax_id", "notes"]
    ordering_fields = ["created_at", "due_date", "code"]

    @extend_schema(
        tags=["Production Orders"],
        summary="Ejecutar transición atómica de estado en la orden de producción",
        request=OrderTransitionInputSerializer,
        responses={200: ProductionOrderSerializer},
    )
    @action(detail=True, methods=["post"], url_path="transition")
    def transition(self, request: Request, pk: str | None = None) -> Response:
        order = self.get_object()
        input_serializer = OrderTransitionInputSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        order.transition_to(
            new_status=input_serializer.validated_data["to_status"],
            user=request.user,
            comment=input_serializer.validated_data.get("comment", ""),
        )
        order.refresh_from_db()
        output_serializer = self.get_serializer(order)
        return Response(output_serializer.data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Production Orders"],
        summary="Descargar cotización formal A4 en PDF (WeasyPrint)",
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    @action(detail=True, methods=["get"], url_path="quote-pdf")
    def quote_pdf(self, request: Request, pk: str | None = None) -> HttpResponse:
        order = self.get_object()
        latest_rate_obj = ExchangeRate.get_latest_rate("VES")
        rate_value: Decimal = (
            latest_rate_obj.rate_to_usd
            if latest_rate_obj is not None
            else settings.DEFAULT_USD_VES_RATE
        )

        items_enriched = []
        for item in order.items.select_related("garment_template", "measurement_profile").all():
            line_usd = item.line_total_usd
            items_enriched.append(
                {
                    "sku": item.garment_template.sku,
                    "name": item.garment_template.name,
                    "person_name": (
                        item.measurement_profile.person_name
                        if item.measurement_profile
                        else "Talla Estándar Lote"
                    ),
                    "size": (
                        item.measurement_profile.standard_size
                        if item.measurement_profile
                        else "STD"
                    ),
                    "customization_notes": item.customization_notes,
                    "quantity": item.quantity,
                    "unit_price_usd": item.unit_price_usd,
                    "line_total_usd": line_usd,
                    "line_total_local": quantize_money(line_usd * rate_value),
                }
            )

        total_usd = order.total_amount_usd
        total_local = quantize_money(total_usd * rate_value)
        paid_usd = order.total_paid_usd
        balance_usd = order.balance_due_usd
        balance_local = quantize_money(balance_usd * rate_value)

        context = {
            "order": order,
            "client": order.client,
            "items": items_enriched,
            "exchange_rate": rate_value,
            "rate_source": latest_rate_obj.source if latest_rate_obj else "Referencial",
            "currency_code": latest_rate_obj.currency_code if latest_rate_obj else "VES",
            "total_usd": total_usd,
            "total_local": total_local,
            "paid_usd": paid_usd,
            "balance_usd": balance_usd,
            "balance_local": balance_local,
            "generated_at": timezone.now(),
        }
        return render_pdf_response(
            template_name="pdf/quote.html",
            context=context,
            filename=f"cotizacion-{order.code}.pdf",
            base_url=request.build_absolute_uri("/"),
        )
