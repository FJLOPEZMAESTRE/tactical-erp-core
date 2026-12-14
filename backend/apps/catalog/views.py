"""API ViewSets for RawMaterial (with low_stock & alerts) and GarmentTemplate."""
from __future__ import annotations

from django.db.models import F, QuerySet
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.catalog.models import GarmentTemplate, RawMaterial
from apps.catalog.serializers import GarmentTemplateSerializer, RawMaterialSerializer


@extend_schema_view(
    list=extend_schema(
        tags=["Catalog - Materials"],
        summary="Listar materias primas e insumos",
        parameters=[
            OpenApiParameter(
                name="low_stock",
                type=OpenApiTypes.BOOL,
                location=OpenApiParameter.QUERY,
                description="Filtra insumos con stock crítico (current_stock <= minimum_stock).",
            ),
        ],
    ),
    retrieve=extend_schema(tags=["Catalog - Materials"], summary="Obtener detalle de materia prima"),
    create=extend_schema(tags=["Catalog - Materials"], summary="Registrar nueva materia prima"),
    update=extend_schema(tags=["Catalog - Materials"], summary="Actualizar materia prima"),
    partial_update=extend_schema(tags=["Catalog - Materials"], summary="Actualizar parcialmente materia prima"),
    destroy=extend_schema(tags=["Catalog - Materials"], summary="Eliminar materia prima"),
)
class RawMaterialViewSet(viewsets.ModelViewSet):
    queryset = RawMaterial.objects.all()
    serializer_class = RawMaterialSerializer
    filterset_fields = ["unit"]
    search_fields = ["sku", "name"]
    ordering_fields = ["sku", "name", "current_stock", "unit_cost_usd"]

    def get_queryset(self) -> QuerySet[RawMaterial]:
        qs = super().get_queryset()
        low_stock_param = self.request.query_params.get("low_stock")
        if low_stock_param is not None:
            normalized = low_stock_param.strip().lower()
            if normalized in {"true", "1", "yes"}:
                qs = qs.filter(current_stock__lte=F("minimum_stock"))
            elif normalized in {"false", "0", "no"}:
                qs = qs.filter(current_stock__gt=F("minimum_stock"))
        return qs

    @extend_schema(
        tags=["Catalog - Materials"],
        summary="Listar alertas activas de insumos en stock crítico",
        responses={200: RawMaterialSerializer(many=True)},
    )
    @action(detail=False, methods=["get"], url_path="alerts")
    def alerts(self, _request: Request) -> Response:
        critical_materials = RawMaterial.objects.filter(
            current_stock__lte=F("minimum_stock")
        ).order_by("current_stock", "sku")
        serializer = self.get_serializer(critical_materials, many=True)
        return Response(serializer.data)


@extend_schema_view(
    list=extend_schema(tags=["Catalog - Garments"], summary="Listar prendas tácticas base con su BOM"),
    retrieve=extend_schema(tags=["Catalog - Garments"], summary="Obtener prenda base y receta BOM"),
    create=extend_schema(tags=["Catalog - Garments"], summary="Crear prenda base con líneas BOM anidadas"),
    update=extend_schema(tags=["Catalog - Garments"], summary="Actualizar prenda base y BOM"),
    partial_update=extend_schema(tags=["Catalog - Garments"], summary="Actualizar parcialmente prenda base"),
    destroy=extend_schema(tags=["Catalog - Garments"], summary="Eliminar prenda base"),
)
class GarmentTemplateViewSet(viewsets.ModelViewSet):
    queryset = GarmentTemplate.objects.prefetch_related("bom_items__raw_material").all()
    serializer_class = GarmentTemplateSerializer
    search_fields = ["sku", "name", "description"]
    ordering_fields = ["sku", "name", "base_price_usd"]
