"""API ViewSets for Clients and Anthropometric Measurement Profiles."""
from __future__ import annotations

from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets

from apps.clients.models import Client, MeasurementProfile
from apps.clients.serializers import ClientSerializer, MeasurementProfileSerializer


@extend_schema_view(
    list=extend_schema(tags=["Clients"], summary="Listar clientes corporativos e individuales"),
    retrieve=extend_schema(tags=["Clients"], summary="Obtener detalle de cliente con fichas de medidas"),
    create=extend_schema(tags=["Clients"], summary="Registrar nuevo cliente"),
    update=extend_schema(tags=["Clients"], summary="Actualizar cliente"),
    partial_update=extend_schema(tags=["Clients"], summary="Actualizar parcialmente cliente"),
    destroy=extend_schema(tags=["Clients"], summary="Eliminar cliente"),
)
class ClientViewSet(viewsets.ModelViewSet):
    queryset = Client.objects.prefetch_related("measurement_profiles").all()
    serializer_class = ClientSerializer
    filterset_fields = ["client_type", "is_active"]
    search_fields = ["name", "tax_id", "email", "phone"]
    ordering_fields = ["name", "created_at"]


@extend_schema_view(
    list=extend_schema(tags=["Measurements"], summary="Listar fichas antropométricas de medidas"),
    retrieve=extend_schema(tags=["Measurements"], summary="Obtener ficha de medidas por ID"),
    create=extend_schema(tags=["Measurements"], summary="Crear ficha antropométrica para un cliente"),
    update=extend_schema(tags=["Measurements"], summary="Actualizar ficha de medidas"),
    partial_update=extend_schema(tags=["Measurements"], summary="Actualizar parcialmente ficha de medidas"),
    destroy=extend_schema(tags=["Measurements"], summary="Eliminar ficha de medidas"),
)
class MeasurementProfileViewSet(viewsets.ModelViewSet):
    queryset = MeasurementProfile.objects.select_related("client").all()
    serializer_class = MeasurementProfileSerializer
    filterset_fields = ["client", "standard_size", "role_or_department"]
    search_fields = ["person_name", "role_or_department", "client__name", "notes"]
    ordering_fields = ["person_name", "created_at"]
