"""Abstract base models for Tactical ERP Core."""
from __future__ import annotations

import uuid

from django.db import models


class TimeStampedUUIDModel(models.Model):
    """
    Abstract base model providing a UUID v4 primary key and audit timestamps.
    """

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
        verbose_name="ID",
    )
    created_at = models.DateTimeField(
        auto_now_add=True,
        db_index=True,
        verbose_name="Fecha de creación",
    )
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name="Última actualización",
    )

    class Meta:
        abstract = True
        ordering = ["-created_at"]
