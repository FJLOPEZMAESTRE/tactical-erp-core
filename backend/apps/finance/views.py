"""API ViewSets for ExchangeRate and Payment (including WeasyPrint Receipt PDF)."""
from __future__ import annotations

from decimal import Decimal

from django.http import HttpResponse
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.core.utils import quantize_money, render_pdf_response
from apps.finance.models import ExchangeRate, Payment
from apps.finance.serializers import ExchangeRateSerializer, PaymentSerializer


@extend_schema_view(
    list=extend_schema(tags=["Finance - Exchange Rates"], summary="Listar historial de tasas cambiarias"),
    retrieve=extend_schema(tags=["Finance - Exchange Rates"], summary="Obtener detalle de tasa cambiaria"),
    create=extend_schema(tags=["Finance - Exchange Rates"], summary="Registrar nueva tasa cambiaria (BCV o Manual)"),
    update=extend_schema(tags=["Finance - Exchange Rates"], summary="Actualizar tasa cambiaria"),
    partial_update=extend_schema(tags=["Finance - Exchange Rates"], summary="Actualizar parcialmente tasa cambiaria"),
    destroy=extend_schema(tags=["Finance - Exchange Rates"], summary="Eliminar tasa cambiaria"),
)
class ExchangeRateViewSet(viewsets.ModelViewSet):
    queryset = ExchangeRate.objects.all()
    serializer_class = ExchangeRateSerializer
    filterset_fields = ["currency_code", "source"]
    ordering_fields = ["effective_at", "created_at", "rate_to_usd"]

    @extend_schema(
        tags=["Finance - Exchange Rates"],
        summary="Obtener la tasa cambiaria vigente más reciente",
        responses={200: ExchangeRateSerializer},
    )
    @action(detail=False, methods=["get"], url_path="latest")
    def latest(self, request: Request) -> Response:
        currency = request.query_params.get("currency_code", "VES")
        latest_rate = ExchangeRate.get_latest_rate(currency)
        if latest_rate is None:
            return Response(
                {"detail": f"No existen tasas registradas para {currency.upper()}."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(self.get_serializer(latest_rate).data)


@extend_schema_view(
    list=extend_schema(tags=["Finance - Payments"], summary="Listar abonos y pagos recibidos"),
    retrieve=extend_schema(tags=["Finance - Payments"], summary="Obtener detalle de recibo de pago"),
    create=extend_schema(tags=["Finance - Payments"], summary="Registrar abono fraccionado o pago total"),
    update=extend_schema(tags=["Finance - Payments"], summary="Actualizar pago"),
    partial_update=extend_schema(tags=["Finance - Payments"], summary="Actualizar parcialmente pago"),
    destroy=extend_schema(tags=["Finance - Payments"], summary="Eliminar pago"),
)
class PaymentViewSet(viewsets.ModelViewSet):
    queryset = Payment.objects.select_related("order", "order__client").prefetch_related(
        "order__items",
        "order__payments",
    ).all()
    serializer_class = PaymentSerializer
    filterset_fields = ["order", "payment_method"]
    search_fields = ["receipt_number", "reference_code", "order__code", "order__client__name"]
    ordering_fields = ["created_at", "amount_usd"]

    @extend_schema(
        tags=["Finance - Payments"],
        summary="Descargar recibo formal de abono en PDF con tasa congelada y saldo restante",
        responses={(200, "application/pdf"): OpenApiTypes.BINARY},
    )
    @action(detail=True, methods=["get"], url_path="receipt-pdf")
    def receipt_pdf(self, request: Request, pk: str | None = None) -> HttpResponse:
        payment = self.get_object()
        order = payment.order

        order_total_usd = order.total_amount_usd
        total_paid_usd = order.total_paid_usd
        remaining_balance_usd = order.balance_due_usd
        previous_paid_usd = quantize_money(
            max(Decimal("0.00"), total_paid_usd - payment.amount_usd)
        )
        remaining_balance_local = quantize_money(
            remaining_balance_usd * payment.exchange_rate_applied
        )

        context = {
            "payment": payment,
            "order": order,
            "client": order.client,
            "order_total_usd": order_total_usd,
            "previous_paid_usd": previous_paid_usd,
            "total_paid_usd": total_paid_usd,
            "remaining_balance_usd": remaining_balance_usd,
            "remaining_balance_local": remaining_balance_local,
            "generated_at": timezone.now(),
        }
        return render_pdf_response(
            template_name="pdf/receipt.html",
            context=context,
            filename=f"recibo-{payment.receipt_number}.pdf",
            base_url=request.build_absolute_uri("/"),
        )
