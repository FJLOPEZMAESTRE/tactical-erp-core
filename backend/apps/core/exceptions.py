"""Domain exceptions and unified DRF exception handler."""
from __future__ import annotations

from typing import Any

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler


class DomainRuleError(DjangoValidationError):
    """Raised when a transactional domain invariant is violated."""


class InvalidStateTransitionError(DomainRuleError):
    """Raised when an invalid production order state transition is attempted."""


class InsufficientStockError(DomainRuleError):
    """Raised when BOM explosion requires more raw material than available stock."""


class OverpaymentError(DomainRuleError):
    """Raised when a payment exceeds the pending balance of a production order."""


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """
    Translates Django's core ValidationError (and domain subclasses) into
    structured HTTP 400 responses compatible with DRF standards.
    """
    if isinstance(exc, DjangoValidationError):
        if hasattr(exc, "message_dict"):
            payload: dict[str, Any] = {
                "detail": "Error de validación de reglas de negocio.",
                "errors": exc.message_dict,
            }
        elif hasattr(exc, "messages"):
            payload = {
                "detail": exc.messages[0] if len(exc.messages) == 1 else "Error de validación.",
                "errors": exc.messages,
            }
        else:
            payload = {"detail": str(exc)}
        return Response(payload, status=status.HTTP_400_BAD_REQUEST)

    response = exception_handler(exc, context)
    if response is not None and isinstance(exc, DRFValidationError):
        if isinstance(response.data, list):
            response.data = {"detail": str(response.data[0]), "errors": response.data}
    return response
