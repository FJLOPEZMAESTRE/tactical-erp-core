import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGarments, fetchMaterials } from "../api/catalog";
import { extractApiErrorMessage } from "../api/client";
import { fetchLatestExchangeRate } from "../api/finance";
import { ErrorState, LoadingState } from "../components/FeedbackStates";
import { GarmentsCatalog } from "../features/catalog/GarmentsCatalog";
import { InventoryTable } from "../features/catalog/InventoryTable";
import { erpKeys } from "../types/erp";

export const InventoryPage: React.FC = () => {
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const materialsQuery = useQuery({
    queryKey: erpKeys.materials(lowStockOnly),
    queryFn: () =>
      fetchMaterials(lowStockOnly ? { low_stock: true } : undefined),
  });

  const allMaterialsQuery = useQuery({
    queryKey: erpKeys.materials(false),
    queryFn: () => fetchMaterials(),
  });

  const garmentsQuery = useQuery({
    queryKey: erpKeys.garments,
    queryFn: () => fetchGarments(),
  });

  const rateQuery = useQuery({
    queryKey: erpKeys.latestRate,
    queryFn: () => fetchLatestExchangeRate("VES"),
  });

  if (materialsQuery.isLoading || garmentsQuery.isLoading) {
    return (
      <LoadingState
        label="Consultando inventario de insumos y recetas BOM..."
        rows={5}
      />
    );
  }

  if (materialsQuery.isError) {
    return (
      <ErrorState
        title="Error al cargar el inventario de materia prima"
        message={extractApiErrorMessage(materialsQuery.error)}
        onRetry={() => {
          void materialsQuery.refetch();
          void garmentsQuery.refetch();
        }}
      />
    );
  }

  const activeRate = rateQuery.data?.rate_to_usd ?? null;

  return (
    <div className="space-y-8">
      <InventoryTable
        materials={materialsQuery.data ?? []}
        lowStockOnly={lowStockOnly}
        onToggleLowStock={setLowStockOnly}
        activeRate={activeRate}
      />

      <GarmentsCatalog
        garments={garmentsQuery.data ?? []}
        materials={allMaterialsQuery.data ?? materialsQuery.data ?? []}
        activeRate={activeRate}
      />
    </div>
  );
};
