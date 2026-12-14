import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  DollarSign,
  FileText,
  Plus,
  Search,
} from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import { downloadOrderQuotePdf, transitionOrder } from "../../api/production";
import { EmptyState, InlineBanner } from "../../components/FeedbackStates";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "../../components/StatusBadge";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_SEQUENCE,
  erpKeys,
  formatUsd,
  formatVes,
  type OrderStatus,
  type ProductionOrder,
} from "../../types/erp";

export interface OrdersBoardProps {
  orders: ProductionOrder[];
  statusFilter: OrderStatus | "ALL";
  onStatusFilterChange: (next: OrderStatus | "ALL") => void;
  activeRate?: string | null;
  onOpenCreateOrder: () => void;
  onQuickPayOrder?: (order: ProductionOrder) => void;
}

export const OrdersBoard: React.FC<OrdersBoardProps> = ({
  orders,
  statusFilter,
  onStatusFilterChange,
  activeRate,
  onOpenCreateOrder,
  onQuickPayOrder,
}) => {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [transitionComment, setTransitionComment] = useState("");
  const [feedback, setFeedback] = useState<{
    variant: "error" | "success";
    message: string;
  } | null>(null);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const visibleOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.client_name.toLowerCase().includes(q) ||
        o.client_tax_id.toLowerCase().includes(q)
    );
  }, [orders, searchTerm]);

  const activeOrder = useMemo(
    () =>
      visibleOrders.find((o) => o.id === selectedOrderId) ??
      visibleOrders[0] ??
      null,
    [visibleOrders, selectedOrderId]
  );

  const transitionMutation = useMutation({
    mutationFn: ({
      orderId,
      toStatus,
      comment,
    }: {
      orderId: string;
      toStatus: OrderStatus;
      comment: string;
    }) => transitionOrder(orderId, { to_status: toStatus, comment }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.materialAlerts });
      setTransitionComment("");
      setSelectedOrderId(updated.id);
      setFeedback({
        variant: "success",
        message: `Orden ${updated.code} actualizada a ${
          ORDER_STATUS_LABELS[updated.status]
        }${
          updated.status === "IN_CUTTING"
            ? " — Explosión BOM verificada y materia prima descontada atómicamente."
            : "."
        }`,
      });
    },
    onError: (err: unknown) => {
      setFeedback({
        variant: "error",
        message: extractApiErrorMessage(err),
      });
    },
  });

  const handleDownloadQuote = async (order: ProductionOrder) => {
    try {
      setDownloadingPdfId(order.id);
      await downloadOrderQuotePdf(order.id, order.code);
    } catch (err) {
      setFeedback({
        variant: "error",
        message: extractApiErrorMessage(err),
      });
    } finally {
      setDownloadingPdfId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por código ORD-2026-XXXX, cliente o RIF..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            type="button"
            onClick={onOpenCreateOrder}
            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            Nueva Orden a Medida
          </button>
        </div>

        {/* Status Stage Pills */}
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Filtrar órdenes por etapa"
        >
          <button
            type="button"
            onClick={() => onStatusFilterChange("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
              statusFilter === "ALL"
                ? "bg-amber-500 text-slate-950 font-semibold"
                : "bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700"
            }`}
          >
            Todas las Etapas
          </button>
          {ORDER_STATUS_SEQUENCE.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onStatusFilterChange(st)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === st
                  ? "bg-amber-500 text-slate-950 font-semibold"
                  : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200"
              }`}
            >
              {ORDER_STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <InlineBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {visibleOrders.length === 0 ? (
        <EmptyState
          title="No se encontraron órdenes de producción"
          description="Ajusta el filtro de etapa o registra una nueva orden de confección a medida."
          actionLabel="Crear Primera Orden"
          onAction={onOpenCreateOrder}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Orders List */}
          <div className="lg:col-span-5 space-y-2.5">
            {visibleOrders.map((order) => {
              const selected = activeOrder?.id === order.id;
              return (
                <div
                  key={order.id}
                  onClick={() => setSelectedOrderId(order.id)}
                  className={`cursor-pointer rounded-xl border p-4 transition ${
                    selected
                      ? "bg-slate-900 border-amber-500/80 shadow-lg shadow-amber-500/5"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-amber-300">
                      {order.code}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white truncate">
                    {order.client_name}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    RIF: {order.client_tax_id}
                    {order.due_date ? ` · Entrega: ${order.due_date}` : ""}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="text-slate-400">Total: </span>
                      <strong className="font-mono text-white">
                        ${formatUsd(order.total_amount_usd)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Saldo: </span>
                      <strong className="font-mono text-amber-300">
                        ${formatUsd(order.balance_due_usd)}
                      </strong>
                    </div>
                    <PaymentStatusBadge status={order.payment_status} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Selected Order Detail & State Machine */}
          <div className="lg:col-span-7">
            {activeOrder && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold font-mono text-white">
                        {activeOrder.code}
                      </h3>
                      <OrderStatusBadge status={activeOrder.status} />
                      <PaymentStatusBadge status={activeOrder.payment_status} />
                      {activeOrder.stock_deducted && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Stock BOM Descontado
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-300 mt-1">
                      {activeOrder.client_name} ·{" "}
                      <span className="font-mono text-xs text-slate-400">
                        {activeOrder.client_tax_id}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingPdfId === activeOrder.id}
                      onClick={() => void handleDownloadQuote(activeOrder)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 transition"
                    >
                      <FileText className="w-3.5 h-3.5 text-sky-400" />
                      {downloadingPdfId === activeOrder.id
                        ? "Generando PDF..."
                        : "Cotización PDF"}
                    </button>

                    {onQuickPayOrder &&
                      parseFloat(activeOrder.balance_due_usd) > 0 &&
                      activeOrder.status !== "CANCELLED" && (
                        <button
                          type="button"
                          onClick={() => onQuickPayOrder(activeOrder)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Registrar Abono
                        </button>
                      )}
                  </div>
                </div>

                {/* Multi-currency Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div className="text-[11px] text-slate-400 uppercase">
                      Total Orden
                    </div>
                    <div className="text-base font-bold font-mono text-white mt-0.5">
                      ${formatUsd(activeOrder.total_amount_usd)} USD
                    </div>
                    {activeRate && (
                      <div className="text-[11px] font-mono text-slate-500">
                        ≈ Bs.{" "}
                        {formatVes(activeOrder.total_amount_usd, activeRate)}
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div className="text-[11px] text-slate-400 uppercase">
                      Total Abonado
                    </div>
                    <div className="text-base font-bold font-mono text-emerald-400 mt-0.5">
                      ${formatUsd(activeOrder.total_paid_usd)} USD
                    </div>
                    {activeRate && (
                      <div className="text-[11px] font-mono text-slate-500">
                        ≈ Bs.{" "}
                        {formatVes(activeOrder.total_paid_usd, activeRate)}
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                    <div className="text-[11px] text-slate-400 uppercase">
                      Saldo Pendiente
                    </div>
                    <div className="text-base font-bold font-mono text-amber-300 mt-0.5">
                      ${formatUsd(activeOrder.balance_due_usd)} USD
                    </div>
                    {activeRate && (
                      <div className="text-[11px] font-mono text-slate-500">
                        ≈ Bs.{" "}
                        {formatVes(activeOrder.balance_due_usd, activeRate)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Deterministic State Transition Controls */}
                <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Transición de Etapa (Máquina de Estados Transaccional)
                  </div>

                  {activeOrder.allowed_next_statuses.length > 0 ? (
                    <>
                      <input
                        type="text"
                        value={transitionComment}
                        onChange={(e) => setTransitionComment(e.target.value)}
                        placeholder="Comentario opcional para bitácora inmutable OrderStatusLog..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                      />
                      <div className="flex flex-wrap gap-2">
                        {activeOrder.allowed_next_statuses.map((nextStatus) => {
                          const isCancel = nextStatus === "CANCELLED";
                          return (
                            <button
                              key={nextStatus}
                              type="button"
                              disabled={transitionMutation.isPending}
                              onClick={() =>
                                transitionMutation.mutate({
                                  orderId: activeOrder.id,
                                  toStatus: nextStatus,
                                  comment: transitionComment.trim(),
                                })
                              }
                              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50 ${
                                isCancel
                                  ? "bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-800"
                                  : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                              }`}
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                              Avanzar a {ORDER_STATUS_LABELS[nextStatus]}
                              {nextStatus === "IN_CUTTING" &&
                                !activeOrder.stock_deducted &&
                                " (Descontar BOM)"}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Orden en estado terminal (
                      {ORDER_STATUS_LABELS[activeOrder.status]}). No admite
                      nuevas transiciones.
                    </p>
                  )}
                </div>

                {/* Order Items Table */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Desglose de Prendas y Medidas ({activeOrder.items.length})
                  </h4>
                  <div className="overflow-x-auto border border-slate-800 rounded-xl">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-950 text-slate-400">
                        <tr>
                          <th className="text-left px-3 py-2.5">
                            SKU / Prenda
                          </th>
                          <th className="text-left px-3 py-2.5">
                            Operador / Talla
                          </th>
                          <th className="text-right px-3 py-2.5">Cant.</th>
                          <th className="text-right px-3 py-2.5">P. Unit</th>
                          <th className="text-right px-3 py-2.5">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {activeOrder.items.map((item) => (
                          <tr key={item.id}>
                            <td className="px-3 py-2.5">
                              <div className="font-mono text-[11px] text-amber-400">
                                {item.garment_sku}
                              </div>
                              <div className="font-medium text-slate-100">
                                {item.garment_name}
                              </div>
                              {item.customization_notes && (
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {item.customization_notes}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="font-mono font-bold text-white">
                                {item.measurement_size ?? "STD"}
                              </span>
                              <div className="text-[11px] text-slate-400">
                                {item.measurement_person_name ??
                                  "Lote estándar"}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              {item.quantity}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono">
                              ${formatUsd(item.unit_price_usd)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-white">
                              ${formatUsd(item.line_total_usd)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Immutable Status Audit Trail */}
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Bitácora Inmutable (OrderStatusLog)
                  </h4>
                  {activeOrder.status_logs.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Sin cambios de estado registrados todavía.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeOrder.status_logs.map((log) => (
                        <div
                          key={log.id}
                          className="bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-mono text-slate-400">
                              {ORDER_STATUS_LABELS[log.from_status]}
                            </span>
                            <span className="text-amber-400 mx-1.5">→</span>
                            <span className="font-mono font-semibold text-amber-300">
                              {ORDER_STATUS_LABELS[log.to_status]}
                            </span>
                            {log.comment && (
                              <span className="text-slate-300 ml-2">
                                — {log.comment}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-slate-500">
                            {log.changed_by_username || "sistema"} ·{" "}
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
