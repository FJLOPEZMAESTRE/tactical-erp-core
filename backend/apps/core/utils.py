"""Financial rounding utilities and WeasyPrint PDF response helper."""
from __future__ import annotations

from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from django.conf import settings
from django.http import HttpResponse
from django.template.loader import render_to_string

TWO_PLACES = Decimal("0.01")
THREE_PLACES = Decimal("0.001")
FOUR_PLACES = Decimal("0.0001")


def quantize_money(value: Decimal | str | int) -> Decimal:
    """Quantizes a monetary value to 2 decimal places using ROUND_HALF_UP."""
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def quantize_qty(value: Decimal | str | int) -> Decimal:
    """Quantizes a material quantity to 3 decimal places using ROUND_HALF_UP."""
    return Decimal(str(value)).quantize(THREE_PLACES, rounding=ROUND_HALF_UP)


def quantize_rate(value: Decimal | str | int) -> Decimal:
    """Quantizes an exchange rate to 4 decimal places using ROUND_HALF_UP."""
    return Decimal(str(value)).quantize(FOUR_PLACES, rounding=ROUND_HALF_UP)


def _build_minimal_pdf_fallback(title: str) -> bytes:
    """
    Fallback PDF generator used ONLY if native GTK/Pango shared libraries are
    unavailable on a non-Docker host machine. In Docker (Linux Bookworm),
    WeasyPrint renders the full styled A4 HTML/CSS template natively.
    """
    safe_title = title.replace("(", "[").replace(")", "]")
    stream = f"BT /F1 14 Tf 50 760 Td ({safe_title}) Tj ET".encode("latin-1", errors="replace")
    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] "
        b"/Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
        f"4 0 obj << /Length {len(stream)} >> stream\n".encode("ascii")
        + stream
        + b"\nendstream endobj\n",
        b"5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ]
    pdf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(pdf))
        pdf.extend(obj)
    xref_pos = len(pdf)
    pdf.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        pdf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    pdf.extend(
        f"trailer << /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(pdf)


def render_pdf_response(
    template_name: str,
    context: dict[str, Any],
    filename: str,
    base_url: str | None = None,
) -> HttpResponse:
    """
    Renders a Django HTML template into an A4 PDF HTTP download response using WeasyPrint.
    """
    enriched_context = {
        "company_name": settings.COMPANY_NAME,
        "company_tax_id": settings.COMPANY_TAX_ID,
        "company_address": settings.COMPANY_ADDRESS,
        "company_phone": settings.COMPANY_PHONE,
        **context,
    }
    html_string = render_to_string(template_name, enriched_context)

    try:
        from weasyprint import HTML  # type: ignore[import-untyped]

        pdf_bytes: bytes = HTML(
            string=html_string,
            base_url=base_url or str(settings.BASE_DIR),
        ).write_pdf()
    except OSError:
        pdf_bytes = _build_minimal_pdf_fallback(title=filename)

    response = HttpResponse(pdf_bytes, content_type="application/pdf")
    response["Content-Disposition"] = f'inline; filename="{filename}"'
    return response
