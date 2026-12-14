import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { DollarSign, Printer } from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import { createPayment, downloadPaymentReceiptPdf } from "../../api/finance";
import { EmptyState, InlineBanner } from "../../components/FeedbackStates";
import { PaymentStatusBadge } from "../../components/StatusBadge";
import {
  PAYMENT_METHOD_LABELS,
  formatUsd,
  formatVes,
  type Payment,
  type PaymentMethod,
  type ProductionOrder,
} from "../../types/erp";

export interface PaymentsPanelProps {
  orders: ProductionOrder[];
  payments: Payment[];
  activeRate?: string | null;
  preselectedOrderId?: string | null;
}

export const PaymentsPanel: React.FC<PaymentsPanelProps> = ({
  orders,
  payments,
  activeRate,
  preselectedOrderId,
}) => {
  const queryClient = useQueryClient();

  const payableOrders = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "CANCELLED" && parseFloat(o.balance_due_usd) > 0
      ),
    [orders]
  );

  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    preselectedOrderId || payableOrders[0]?.id || orders[0]?.id || ""
  );
  const [amountUsd, setAmountUsd] = useState("");
  const [customRate, setCustomRate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("ZELLE");
  const [referenceCode, setReferenceCode] = useState("");
  const [feedback, setFeedback] = useState<{
    variant: "error" | "success";
    message: string;
  } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedOrderId) {
      setSelectedOrderId(preselectedOrderId);
      const found = orders.find((o) => o.id === preselectedOrderId);
      if (found && parseFloat(found.balance_due_usd) > 0) {
        setAmountUsd(found.balance_due_usd);
      }
    }
  }, [preselectedOrderId, orders]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? orders[0] ?? null,
    [orders, selectedOrderId]
  );

  const effectiveRate = customRate.trim() || activeRate || null;

  const paymentMutation = useMutation({
    mutationFn: createPayment,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      setAmountUsd("");
      setCustomRate("");
      setReferenceCode("");
      setFeedback({
        variant: "success",
        message: `Recibo ${created.receipt_number} registrado por $${formatUsd(
          created.amount_usd
        )} USD (Tasa congelada: Bs. ${
          created.exchange_rate_applied
        } → Bs. ${formatUsd(created.amount_local_currency)} VES).`,
      });
    },
    onError: (err: unknown) => {
      setFeedback({
        variant: "error",
        message: extractApiErrorMessage(err),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedOrder) {
      setFeedback({
        variant: "error",
        message: "Selecciona una orden de producción válida.",
      });
      return;
    }

    const amount = parseFloat(amountUsd);
    const maxBalance = parseFloat(selectedOrder.balance_due_usd);

    if (Number.isNaN(amount) || amount <= 0) {
      setFeedback({
        variant: "error",
        message: "El monto del abono en USD debe ser mayor a $0.00.",
      });
      return;
    }

    if (amount > maxBalance + 1e-6) {
      setFeedback({
        variant: "error",
        message: `El monto ingresado ($${amount.toFixed(
          2
        )} USD) supera el saldo pendiente de la orden ${
          selectedOrder.code
        } ($${formatUsd(selectedOrder.balance_due_usd)} USD).`,
      });
      return;
    }

    paymentMutation.mutate({
      order: selectedOrder.id,
      amount_usd: amount.toFixed(2),
      exchange_rate_applied: customRate.trim() || null,
      payment_method: paymentMethod,
      reference_code: referenceCode.trim(),
    });
  };

  const handleDownloadReceipt = async (payment: Payment) => {
    try {
      setDownloadingId(payment.id);
      await downloadPaymentReceiptPdf(payment.id, payment.receipt_number);
    } catch (err) {
      setFeedback({
        variant: "error",
        message: extractApiErrorMessage(err),
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <InlineBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Order Financial Summary & Fractional Installment Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-emerald-400" />
            Registrar Abono Fraccionado o Liquidación
          </h3>
          {selectedOrder && (
            <PaymentStatusBadge status={selectedOrder.payment_status} />
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-300 mb-1">
                Orden de Producción *
              </label>
              <select
                value={selectedOrder?.id ?? ""}
                onChange={(e) => {
                  setSelectedOrderId(e.target.value);
                  const ord = orders.find((o) => o.id === e.target.value);
                  if (ord) setAmountUsd(ord.balance_due_usd);
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              >
                {orders.map((ord) => (
                  <option key={ord.id} value={ord.id}>
                    {ord.code} — {ord.client_name} (Saldo: $
                    {formatUsd(ord.balance_due_usd)})
                  </option>
                ))}
              </select>
            </div>

            {selectedOrder && (
              <div className="grid grid-cols-3 gap-2 bg-slate-950 border border-slate-800 rounded-lg p-2.5 font-mono">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">
                    Total
                  </div>
                  <div className="text-white font-semibold">
                    ${formatUsd(selectedOrder.total_amount_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">
                    Abonado
                  </div>
                  <div className="text-emerald-400 font-semibold">
                    ${formatUsd(selectedOrder.total_paid_usd)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase">
                    Saldo
                  </div>
                  <div className="text-amber-300 font-bold">
                    ${formatUsd(selectedOrder.balance_due_usd)}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">
                Monto Abono (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amountUsd}
                onChange={(e) => setAmountUsd(e.target.value)}
                placeholder="0.00"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">
                Tasa (Opcional)
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder={
                  activeRate ? `Auto: ${activeRate}` : "Tasa vigente"
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white placeholder-slate-500"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">
                Método de Pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              >
                {(
                  Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]
                ).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Referencia</label>
              <input
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="Ej: ZLL-994012"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-slate-400">
              Equivalente estimado a congelar (ROUND_HALF_UP):{" "}
              <strong className="font-mono text-emerald-400">
                Bs. {formatVes(amountUsd || "0", effectiveRate)} VES
              </strong>
            </div>

            <button
              type="submit"
              disabled={
                paymentMutation.isPending ||
                !selectedOrder ||
                parseFloat(selectedOrder.balance_due_usd) <= 0 ||
                selectedOrder.status === "CANCELLED"
              }
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold transition"
            >
              {paymentMutation.isPending
                ? "Procesando recibo..."
                : "Registrar Abono & Congelar Tasa"}
            </button>
          </div>
        </form>
      </div>

      {/* Payments Ledger */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-white">
          Libro Mayor de Recibos Emitidos ({payments.length})
        </h3>

        {payments.length === 0 ? (
          <EmptyState
            title="Sin abonos registrados"
            description="Los pagos registrados aparecerán aquí con su recibo oficial PDF y tasa cambiaria congelada."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="text-left px-3 py-2.5">Recibo</th>
                  <th className="text-left px-3 py-2.5">Orden / Cliente</th>
                  <th className="text-left px-3 py-2.5">Método / Ref.</th>
                  <th className="text-right px-3 py-2.5">Abono USD</th>
                  <th className="text-right px-3 py-2.5">Tasa Congelada</th>
                  <th className="text-right px-3 py-2.5">Equivalente VES</th>
                  <th className="text-right px-3 py-2.5">Comprobante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {payments.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-800/30">
                    <td className="px-3 py-2.5 font-mono font-bold text-emerald-300">
                      {pay.receipt_number}
                      <div className="text-[10px] text-slate-500 font-normal">
                        {new Date(pay.created_at).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-amber-300 font-semibold">
                        {pay.order_code}
                      </div>
                      <div className="text-slate-400 truncate max-w-[180px]">
                        {pay.client_name}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-slate-200">
                        {pay.payment_method_display ||
                          PAYMENT_METHOD_LABELS[pay.payment_method]}
                      </div>
                      {pay.reference_code && (
                        <div className="font-mono text-[11px] text-slate-500">
                          {pay.reference_code}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-white">
                      ${formatUsd(pay.amount_usd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                      Bs. {pay.exchange_rate_applied}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-300">
                      Bs. {formatUsd(pay.amount_local_currency)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        disabled={downloadingId === pay.id}
                        onClick={() => void handleDownloadReceipt(pay)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 inline-flex items-center gap-1.5 transition"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-400" />
                        {downloadingId === pay.id ? "..." : "Recibo PDF"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
