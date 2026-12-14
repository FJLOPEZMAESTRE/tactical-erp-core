import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGarments } from "../api/catalog";
import { extractApiErrorMessage } from "../api/client";
import { fetchClients } from "../api/clients";
import { fetchLatestExchangeRate } from "../api/finance";
import { fetchOrders } from "../api/production";
import { ErrorState, LoadingState } from "../components/FeedbackStates";
import { CreateOrderModal } from "../features/production/CreateOrderModal";
import { OrdersBoard } from "../features/production/OrdersBoard";
import { erpKeys, type OrderStatus, type ProductionOrder } from "../types/erp";

export interface OrdersPageProps {
  onNavigateToPayOrder?: (order: ProductionOrder) => void;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({
  onNavigateToPayOrder,
}) => {
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const ordersQuery = useQuery({
    queryKey: erpKeys.orders(statusFilter),
    queryFn: () =>
      fetchOrders(
        statusFilter === "ALL" ? undefined : { status: statusFilter }
      ),
  });

  const clientsQuery = useQuery({
    queryKey: erpKeys.clients(),
    queryFn: () => fetchClients(),
  });

  const garmentsQuery = useQuery({
    queryKey: erpKeys.garments,
    queryFn: () => fetchGarments(),
  });

  const rateQuery = useQuery({
    queryKey: erpKeys.latestRate,
    queryFn: () => fetchLatestExchangeRate("VES"),
  });

  if (ordersQuery.isLoading) {
    return (
      <LoadingState
        label="Consultando órdenes de producción y bitácoras de estado..."
        rows={5}
      />
    );
  }

  if (ordersQuery.isError) {
    return (
      <ErrorState
        title="No se pudieron cargar las órdenes de producción"
        message={extractApiErrorMessage(ordersQuery.error)}
        onRetry={() => void ordersQuery.refetch()}
      />
    );
  }

  return (
    <>
      <OrdersBoard
        orders={ordersQuery.data ?? []}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        activeRate={rateQuery.data?.rate_to_usd ?? null}
        onOpenCreateOrder={() => setCreateModalOpen(true)}
        onQuickPayOrder={onNavigateToPayOrder}
      />

      <CreateOrderModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        clients={clientsQuery.data ?? []}
        garments={garmentsQuery.data ?? []}
        activeRate={rateQuery.data?.rate_to_usd ?? null}
      />
    </>
  );
};
