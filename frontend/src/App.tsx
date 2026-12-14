import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout, type AppRoute } from "./components/Layout";
import { ClientsPage } from "./pages/ClientsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { FinancePage } from "./pages/FinancePage";
import { InventoryPage } from "./pages/InventoryPage";
import { OrdersPage } from "./pages/OrdersPage";
import type { ProductionOrder } from "./types/erp";

const defaultQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export interface AppProps {
  queryClient?: QueryClient;
}

export const App: React.FC<AppProps> = ({
  queryClient = defaultQueryClient,
}) => {
  const [route, setRoute] = useState<AppRoute>("dashboard");
  const [paymentOrderId, setPaymentOrderId] = useState<string | null>(null);

  const handleQuickPayOrder = (order: ProductionOrder) => {
    setPaymentOrderId(order.id);
    setRoute("finance");
  };

  const handleNavigate = (nextRoute: AppRoute) => {
    if (nextRoute !== "finance") {
      setPaymentOrderId(null);
    }
    setRoute(nextRoute);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <Layout activeRoute={route} onNavigate={handleNavigate}>
        {route === "dashboard" && <DashboardPage onNavigate={handleNavigate} />}
        {route === "orders" && (
          <OrdersPage onNavigateToPayOrder={handleQuickPayOrder} />
        )}
        {route === "clients" && <ClientsPage />}
        {route === "inventory" && <InventoryPage />}
        {route === "finance" && (
          <FinancePage preselectedOrderId={paymentOrderId} />
        )}
      </Layout>
    </QueryClientProvider>
  );
};

export default App;
