"""
Unit and API integration tests for ExchangeRate freezing, fractional Payment
balance calculations (ROUND_HALF_UP), overpayment rejection, and WeasyPrint PDFs.
"""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError
from django.utils import timezone
from rest_framework import status

from apps.finance.models import ExchangeRate, Payment
from apps.production.models import ProductionOrder


@pytest.mark.django_db
class TestMultiCurrencyPaymentsAndBalances:
    def test_exchange_rate_freezing_and_round_half_up(
        self,
        draft_order: ProductionOrder,
        active_exchange_rate: ExchangeRate,
    ) -> None:
        # draft_order total is 4 * $50.00 = $200.00 USD
        assert draft_order.total_amount_usd == Decimal("200.00")
        assert draft_order.payment_status == ProductionOrder.PaymentStatus.PENDING

        # 33.33 USD * 52.4555 VES => 1748.341815 => 1748.34; test explicit HALF_UP boundary:
        # Let's create a newer latest rate 52.4550 -> 10.01 * 52.4550 = 525.07455 -> 525.07
        # and 10.00 * 52.4555 -> 524.555 -> ROUND_HALF_UP -> 524.56!
        precise_rate = ExchangeRate.objects.create(
            currency_code="VES",
            rate_to_usd=Decimal("52.4555"),
            source=ExchangeRate.RateSource.BCV,
            effective_at=timezone.now() + timedelta(minutes=5),
        )

        payment_1 = Payment.objects.create(
            order=draft_order,
            amount_usd=Decimal("10.00"),
            payment_method=Payment.PaymentMethod.MOBILE_PAYMENT,
            reference_code="PM-001122",
        )

        assert payment_1.receipt_number.startswith("REC-")
        assert payment_1.exchange_rate_applied == precise_rate.rate_to_usd
        # 10.00 * 52.4555 = 524.555 -> ROUND_HALF_UP must yield 524.56 (not banker's rounding)
        assert payment_1.amount_local_currency == Decimal("524.56")

        # Subsequent BCV rate hike must NOT mutate historical payment_1
        ExchangeRate.objects.create(
            currency_code="VES",
            rate_to_usd=Decimal("58.9000"),
            source=ExchangeRate.RateSource.BCV,
            effective_at=timezone.now() + timedelta(hours=2),
        )
        payment_1.refresh_from_db()
        assert payment_1.exchange_rate_applied == Decimal("52.4555")
        assert payment_1.amount_local_currency == Decimal("524.56")

    def test_fractional_payments_update_balance_and_reject_overpayment(
        self,
        api_client,
        draft_order: ProductionOrder,
        active_exchange_rate: ExchangeRate,
    ) -> None:
        # First installment: $80.00 of $200.00
        res_p1 = api_client.post(
            "/api/v1/payments/",
            {
                "order": str(draft_order.id),
                "amount_usd": "80.00",
                "payment_method": "ZELLE",
                "reference_code": "ZELLE-001",
            },
            format="json",
        )
        assert res_p1.status_code == status.HTTP_201_CREATED

        res_order = api_client.get(f"/api/v1/orders/{draft_order.id}/")
        order_data = res_order.json()
        assert order_data["total_amount_usd"] == "200.00"
        assert order_data["total_paid_usd"] == "80.00"
        assert order_data["balance_due_usd"] == "120.00"
        assert order_data["payment_status"] == "PARTIAL"

        # Overpayment attempt: $120.01 > $120.00 remaining balance -> HTTP 400
        res_over = api_client.post(
            "/api/v1/payments/",
            {
                "order": str(draft_order.id),
                "amount_usd": "120.01",
                "payment_method": "CASH_USD",
            },
            format="json",
        )
        assert res_over.status_code == status.HTTP_400_BAD_REQUEST

        # Exact remaining balance payment: $120.00 -> PAID
        res_p2 = api_client.post(
            "/api/v1/payments/",
            {
                "order": str(draft_order.id),
                "amount_usd": "120.00",
                "exchange_rate_applied": "53.1000",
                "payment_method": "WIRE_TRANSFER",
                "reference_code": "TRF-002",
            },
            format="json",
        )
        assert res_p2.status_code == status.HTTP_201_CREATED
        assert res_p2.json()["amount_local_currency"] == "6372.00"

        res_order_paid = api_client.get(f"/api/v1/orders/{draft_order.id}/")
        paid_data = res_order_paid.json()
        assert paid_data["balance_due_usd"] == "0.00"
        assert paid_data["payment_status"] == "PAID"

        # Any additional payment on a fully paid order raises ValidationError
        with pytest.raises(ValidationError):
            Payment.objects.create(
                order=draft_order,
                amount_usd=Decimal("1.00"),
                payment_method=Payment.PaymentMethod.CASH_USD,
            )


@pytest.mark.django_db
class TestPDFDocumentEndpoints:
    def test_order_quote_pdf_generation(
        self,
        api_client,
        draft_order: ProductionOrder,
        active_exchange_rate: ExchangeRate,
    ) -> None:
        response = api_client.get(f"/api/v1/orders/{draft_order.id}/quote-pdf/")
        assert response.status_code == status.HTTP_200_OK
        assert response["Content-Type"] == "application/pdf"
        assert draft_order.code in response["Content-Disposition"]
        assert response.content.startswith(b"%PDF-")
        assert len(response.content) > 200

    def test_payment_receipt_pdf_generation(
        self,
        api_client,
        draft_order: ProductionOrder,
        active_exchange_rate: ExchangeRate,
    ) -> None:
        payment = Payment.objects.create(
            order=draft_order,
            amount_usd=Decimal("75.00"),
            payment_method=Payment.PaymentMethod.ZELLE,
            reference_code="ZLL-PDF-TEST",
        )
        response = api_client.get(f"/api/v1/payments/{payment.id}/receipt-pdf/")
        assert response.status_code == status.HTTP_200_OK
        assert response["Content-Type"] == "application/pdf"
        assert payment.receipt_number in response["Content-Disposition"]
        assert response.content.startswith(b"%PDF-")
        assert len(response.content) > 200
