import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { fetchMaterialAlerts } from "../api/catalog";
import { extractApiErrorMessage } from "../api/client";
import { fetchLatestExchangeRate, fetchPayments } from "../api/finance";
import { fetchOrders } from "../api/production";
import { ErrorState, LoadingState } from "../components/FeedbackStates";
import type { AppRoute } from "../components/Layout";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "../components/StatusBadge";
import {
  ORDER_STATUS_LABELS,
  erpKeys,
  formatUsd,
  formatVes,
} from "../types/erp";

export interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const ordersQuery = useQuery({
    queryKey: erpKeys.orders(),
    queryFn: () => fetchOrders(),
  });

  const alertsQuery = useQuery({
    queryKey: erpKeys.materialAlerts,
    queryFn: fetchMaterialAlerts,
  });

  const rateQuery = useQuery({
    queryKey: erpKeys.latestRate,
    queryFn: () => fetchLatestExchangeRate("VES"),
  });

  const paymentsQuery = useQuery({
    queryKey: erpKeys.payments(),
    queryFn: () => fetchPayments(),
  });

  const activeRate = rateQuery.data?.rate_to_usd ?? null;

  const metrics = useMemo(() => {
    const orders = ordersQuery.data ?? [];
    const nonCancelled = orders.filter((o) => o.status !== "CANCELLED");
    const inProgress = nonCancelled.filter((o) => o.status !== "DELIVERED");
    const totalPortfolio = nonCancelled.reduce(
      (sum, o) => sum + parseFloat(o.total_amount_usd || "0"),
      0
    );
    const totalCollected = nonCancelled.reduce(
      (sum, o) => sum + parseFloat(o.total_paid_usd || "0"),
      0
    );
    const accountsReceivable = nonCancelled.reduce(
      (sum, o) => sum + parseFloat(o.balance_due_usd || "0"),
      0
    );

    const byStatus: Record<string, number> = {};
    for (const o of inProgress) {
      byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    }

    return {
      activeCount: inProgress.length,
      totalPortfolio,
      totalCollected,
      accountsReceivable,
      byStatus,
      recentOrders: orders.slice(0, 5),
    };
  }, [ordersQuery.data]);

  if (ordersQuery.isLoading || alertsQuery.isLoading) {
    return (
      <LoadingState
        label="Sincronizando indicadores operativos y financieros..."
        rows={4}
      />
    );
  }

  if (ordersQuery.isError) {
    return (
      <ErrorState
        title="No se pudieron cargar los KPIs del Dashboard"
        message={extractApiErrorMessage(ordersQuery.error)}
        onRetry={() => {
          void ordersQuery.refetch();
          void alertsQuery.refetch();
          void rateQuery.refetch();
          void paymentsQuery.refetch();
        }}
      />
    );
  }

  const criticalAlerts = alertsQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider">
            <span>Órdenes en Planta</span>
            <ClipboardList className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            {metrics.activeCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            className="mt-2 text-xs text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
          >
            Ver tablero de estados <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider">
            <span>Cuentas por Cobrar</span>
            <DollarSign className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-300">
            ${formatUsd(metrics.accountsReceivable)}{" "}
            <span className="text-xs font-normal text-slate-400">USD</span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-500">
            ≈ Bs. {formatVes(metrics.accountsReceivable, activeRate)} VES
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider">
            <span>Recaudación Confirmada</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            ${formatUsd(metrics.totalCollected)}{" "}
            <span className="text-xs font-normal text-slate-400">USD</span>
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {paymentsQuery.data?.length ?? 0} abonos con tasa congelada
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider">
            <span>Alertas de Stock BOM</span>
            <AlertTriangle
              className={`w-4 h-4 ${
                criticalAlerts.length > 0 ? "text-rose-400" : "text-emerald-400"
              }`}
            />
          </div>
          <div
            className={`mt-2 text-2xl font-bold font-mono ${
              criticalAlerts.length > 0 ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {criticalAlerts.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("inventory")}
            className="mt-2 text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            Inspeccionar almacén <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Active Orders */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Órdenes Recientes y Estado de Cobro
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("orders")}
              className="text-xs text-amber-400 hover:text-amber-300 font-semibold"
            >
              Gestionar todas →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="text-left px-3 py-2.5">Código</th>
                  <th className="text-left px-3 py-2.5">Cliente</th>
                  <th className="text-center px-3 py-2.5">Etapa</th>
                  <th className="text-right px-3 py-2.5">Total USD</th>
                  <th className="text-right px-3 py-2.5">Saldo USD</th>
                  <th className="text-center px-3 py-2.5">Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {metrics.recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-800/30">
                    <td className="px-3 py-2.5 font-mono font-bold text-amber-300">
                      {ord.code}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200 truncate max-w-[180px]">
                      {ord.client_name}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <OrderStatusBadge status={ord.status} />
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-white">
                      ${formatUsd(ord.total_amount_usd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-amber-300">
                      ${formatUsd(ord.balance_due_usd)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <PaymentStatusBadge status={ord.payment_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Critical Stock Alerts & Stage Distribution */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Insumos en Nivel Crítico
            </h3>
            {criticalAlerts.length === 0 ? (
              <p className="text-xs text-emerald-400">
                Todos los insumos superan el stock mínimo de seguridad.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {criticalAlerts.map((mat) => (
                  <li
                    key={mat.id}
                    className="bg-rose-950/40 border border-rose-800/80 rounded-lg p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-rose-300">
                        {mat.sku}
                      </div>
                      <div className="text-slate-300 truncate">{mat.name}</div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div className="font-bold text-rose-300">
                        {mat.current_stock} {mat.unit}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Mín: {mat.minimum_stock}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Carga por Etapa Activa
            </h3>
            {Object.keys(metrics.byStatus).length === 0 ? (
              <p className="text-xs text-slate-500">Sin órdenes activas.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {Object.entries(metrics.byStatus).map(([st, count]) => (
                  <div
                    key={st}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    <span className="text-slate-300">
                      {ORDER_STATUS_LABELS[st as keyof typeof ORDER_STATUS_LABELS]}
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
