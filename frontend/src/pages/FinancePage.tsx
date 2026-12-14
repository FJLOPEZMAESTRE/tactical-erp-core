import React from "react";
import { useQuery } from "@tanstack/react-query";
import { extractApiErrorMessage } from "../api/client";
import { fetchExchangeRates, fetchPayments } from "../api/finance";
import { fetchOrders } from "../api/production";
import { ErrorState, LoadingState } from "../components/FeedbackStates";
import { ExchangeRatesCard } from "../features/finance/ExchangeRatesCard";
import { PaymentsPanel } from "../features/finance/PaymentsPanel";
import { erpKeys } from "../types/erp";

export interface FinancePageProps {
  preselectedOrderId?: string | null;
}

export const FinancePage: React.FC<FinancePageProps> = ({
  preselectedOrderId,
}) => {
  const ratesQuery = useQuery({
    queryKey: erpKeys.exchangeRates,
    queryFn: fetchExchangeRates,
  });

  const paymentsQuery = useQuery({
    queryKey: erpKeys.payments(),
    queryFn: () => fetchPayments(),
  });

  const ordersQuery = useQuery({
    queryKey: erpKeys.orders(),
    queryFn: () => fetchOrders(),
  });

  if (
    ratesQuery.isLoading ||
    paymentsQuery.isLoading ||
    ordersQuery.isLoading
  ) {
    return (
      <LoadingState
        label="Cargando tasas cambiarias, saldos y recibos emitidos..."
        rows={5}
      />
    );
  }

  if (ratesQuery.isError || paymentsQuery.isError) {
    return (
      <ErrorState
        title="No se pudo consultar el módulo financiero"
        message={extractApiErrorMessage(
          ratesQuery.error ?? paymentsQuery.error
        )}
        onRetry={() => {
          void ratesQuery.refetch();
          void paymentsQuery.refetch();
          void ordersQuery.refetch();
        }}
      />
    );
  }

  const rates = ratesQuery.data ?? [];
  const activeRate = rates[0]?.rate_to_usd ?? null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4">
        <ExchangeRatesCard rates={rates} />
      </div>
      <div className="lg:col-span-8">
        <PaymentsPanel
          orders={ordersQuery.data ?? []}
          payments={paymentsQuery.data ?? []}
          activeRate={activeRate}
          preselectedOrderId={preselectedOrderId}
        />
      </div>
    </div>
  );
};
