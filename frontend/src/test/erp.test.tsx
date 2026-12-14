import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { ApiClientError, extractApiErrorMessage } from "../api/client";
import * as productionApi from "../api/production";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  StockStatusBadge,
} from "../components/StatusBadge";
import { OrdersBoard } from "../features/production/OrdersBoard";
import { PaymentsPanel } from "../features/finance/PaymentsPanel";
import { formatVes, type ProductionOrder } from "../types/erp";

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

const sampleOrder: ProductionOrder = {
  id: "ord-uuid-1",
  code: "ORD-2026-0001",
  client: "cli-uuid-1",
  client_name: "Seguridad Escudo Norte C.A.",
  client_tax_id: "J-30984512-7",
  status: "QUOTED",
  status_display: "Cotizada",
  due_date: "2026-12-30",
  notes: "Orden prioritaria",
  stock_deducted: false,
  total_amount_usd: "200.00",
  total_paid_usd: "80.00",
  balance_due_usd: "120.00",
  payment_status: "PARTIAL",
  allowed_next_statuses: ["IN_CUTTING", "CANCELLED"],
  items: [
    {
      id: "item-1",
      garment_template: "gar-1",
      garment_sku: "GAR-TAC-SHIRT",
      garment_name: "Camisa Táctica Ripstop",
      measurement_profile: "prof-1",
      measurement_person_name: "Cap. Carlos Mendoza",
      measurement_size: "L",
      quantity: 4,
      unit_price_usd: "50.00",
      line_total_usd: "200.00",
      customization_notes: "Bordado pecho",
    },
  ],
  status_logs: [
    {
      id: "log-1",
      from_status: "DRAFT",
      to_status: "QUOTED",
      changed_by: 1,
      changed_by_username: "admin",
      comment: "Cotización aprobada",
      created_at: "2026-12-14T12:00:00Z",
    },
  ],
  created_at: "2026-12-14T10:00:00Z",
  updated_at: "2026-12-14T12:00:00Z",
};

describe("API error extraction & currency helpers", () => {
  it("extracts domain validation errors from Django custom_exception_handler payloads", () => {
    const axiosErr = new AxiosError(
      "Bad Request",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 400,
        statusText: "Bad Request",
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {
          detail:
            "Stock insuficiente de materia prima para iniciar corte: VEL-TAC-ODG",
          errors: [
            "Stock insuficiente de materia prima para iniciar corte: VEL-TAC-ODG",
          ],
        },
      }
    );

    expect(extractApiErrorMessage(axiosErr)).toContain("VEL-TAC-ODG");
  });

  it("formats VES amounts with ROUND_HALF_UP financial precision", () => {
    // 10.00 * 52.4555 = 524.555 -> ROUND_HALF_UP => 524,56 in es-VE
    expect(formatVes("10.00", "52.4555")).toBe("524,56");
  });
});

describe("StatusBadge components", () => {
  it("renders order, payment, and stock badges accurately", () => {
    render(
      <div>
        <OrderStatusBadge status="IN_CUTTING" />
        <PaymentStatusBadge status="PARTIAL" />
        <StockStatusBadge isLowStock={true} />
      </div>
    );

    expect(screen.getByText("En Corte")).toBeInTheDocument();
    expect(screen.getByText("Abono Parcial")).toBeInTheDocument();
    expect(screen.getByText("STOCK CRÍTICO")).toBeInTheDocument();
  });
});

describe("OrdersBoard & PaymentsPanel workflows", () => {
  it("displays readable BOM stock shortage error when IN_CUTTING transition fails", async () => {
    const spy = vi
      .spyOn(productionApi, "transitionOrder")
      .mockRejectedValueOnce(
        new ApiClientError(
          "Stock insuficiente de materia prima para iniciar corte: VEL-TAC-ODG (faltan 8.500 M)",
          400
        )
      );

    renderWithQuery(
      <OrdersBoard
        orders={[sampleOrder]}
        statusFilter="ALL"
        onStatusFilterChange={() => {}}
        activeRate="52.4500"
        onOpenCreateOrder={() => {}}
      />
    );

    const cutBtn = screen.getByRole("button", {
      name: /Avanzar a En Corte/i,
    });
    fireEvent.click(cutBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("VEL-TAC-ODG");
    });

    spy.mockRestore();
  });

  it("blocks fractional payments that exceed order pending balance", async () => {
    renderWithQuery(
      <PaymentsPanel
        orders={[sampleOrder]}
        payments={[]}
        activeRate="52.4500"
        preselectedOrderId={sampleOrder.id}
      />
    );

    const amountInput = screen.getByPlaceholderText("0.00");
    fireEvent.change(amountInput, { target: { value: "150.00" } });

    const submitBtn = screen.getByRole("button", {
      name: /Registrar Abono & Congelar Tasa/i,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "supera el saldo pendiente"
      );
    });
  });
});
