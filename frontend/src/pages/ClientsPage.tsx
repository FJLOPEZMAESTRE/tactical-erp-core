import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { extractApiErrorMessage } from "../api/client";
import { fetchClients } from "../api/clients";
import { ErrorState, LoadingState } from "../components/FeedbackStates";
import { ClientsList } from "../features/clients/ClientsList";
import { MeasurementsDrawer } from "../features/clients/MeasurementsDrawer";
import { erpKeys, type Client } from "../types/erp";

export const ClientsPage: React.FC = () => {
  const [drawerClient, setDrawerClient] = useState<Client | null>(null);

  const clientsQuery = useQuery({
    queryKey: erpKeys.clients(),
    queryFn: () => fetchClients(),
  });

  if (clientsQuery.isLoading) {
    return (
      <LoadingState
        label="Cargando cartera de clientes y fichas antropométricas..."
        rows={4}
      />
    );
  }

  if (clientsQuery.isError) {
    return (
      <ErrorState
        title="No se pudo consultar el directorio de clientes"
        message={extractApiErrorMessage(clientsQuery.error)}
        onRetry={() => void clientsQuery.refetch()}
      />
    );
  }

  return (
    <>
      <ClientsList
        clients={clientsQuery.data ?? []}
        onInspectMeasurements={(client) => setDrawerClient(client)}
      />

      <MeasurementsDrawer
        client={drawerClient}
        onClose={() => setDrawerClient(null)}
      />
    </>
  );
};
