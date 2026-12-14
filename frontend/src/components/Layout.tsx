import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ClipboardList,
  DollarSign,
  LayoutDashboard,
  Layers,
  Menu,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { fetchMaterialAlerts } from "../api/catalog";
import { API_BASE_URL } from "../api/client";
import { fetchLatestExchangeRate } from "../api/finance";
import { erpKeys } from "../types/erp";

export type AppRoute =
  | "dashboard"
  | "orders"
  | "clients"
  | "inventory"
  | "finance";

export interface LayoutProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppRoute;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Panel Operativo",
    description: "KPIs, alertas y cobranzas",
    icon: LayoutDashboard,
  },
  {
    id: "orders",
    label: "Órdenes & Planta",
    description: "Máquina de estados y PDF",
    icon: ClipboardList,
  },
  {
    id: "clients",
    label: "Clientes & Medidas",
    description: "Fichas antropométricas",
    icon: Users,
  },
  {
    id: "inventory",
    label: "Inventario & BOM",
    description: "Insumos y recetas textiles",
    icon: Layers,
  },
  {
    id: "finance",
    label: "Tesorería USD/VES",
    description: "Tasas BCV y abonos",
    icon: DollarSign,
  },
];

export const Layout: React.FC<LayoutProps> = ({
  activeRoute,
  onNavigate,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const queryClient = useQueryClient();

  const {
    data: latestRate,
    isError: rateError,
    isFetching: rateFetching,
  } = useQuery({
    queryKey: erpKeys.latestRate,
    queryFn: () => fetchLatestExchangeRate("VES"),
    retry: 1,
  });

  const { data: alerts } = useQuery({
    queryKey: erpKeys.materialAlerts,
    queryFn: fetchMaterialAlerts,
    retry: 1,
  });

  const criticalCount = alerts?.length ?? 0;

  const handleGlobalRefresh = () => {
    void queryClient.invalidateQueries();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 xl:w-72 flex-col border-r border-slate-800/90 bg-slate-900/70 shrink-0">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-wide text-white truncate">
              TACTICAL ERP CORE
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              Manufactura &amp; Tesorería
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.id;
            const showStockBadge =
              item.id === "inventory" && criticalCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between gap-2 ${
                  active
                    ? "bg-amber-500/15 border border-amber-500/40 text-amber-300"
                    : "text-slate-300 hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-amber-400" : "text-slate-400"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {item.description}
                    </div>
                  </div>
                </div>
                {showStockBadge && (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
                    {criticalCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 text-[11px] text-slate-500 space-y-1">
          <div className="font-mono truncate" title={API_BASE_URL}>
            API: {API_BASE_URL}
          </div>
          <div>Django 5 · PostgreSQL 16 · WeasyPrint</div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-slate-900 border-r border-slate-800 p-4 flex flex-col z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                <span className="font-bold text-sm text-white">
                  TACTICAL ERP CORE
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-xs font-semibold ${
                      active
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header with Active Exchange Rate */}
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/85 backdrop-blur px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 rounded-lg bg-slate-800 text-slate-200"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">
                {NAV_ITEMS.find((i) => i.id === activeRoute)?.label}
              </h2>
              <p className="text-xs text-slate-400 hidden sm:block">
                {NAV_ITEMS.find((i) => i.id === activeRoute)?.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {criticalCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("inventory")}
                className="px-3 py-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900/80 border border-rose-800 text-rose-200 text-xs font-medium inline-flex items-center gap-1.5 transition"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                <span>{criticalCount} Stock Crítico</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate("finance")}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 text-xs inline-flex items-center gap-2 transition"
              title="Consultar o actualizar tasa cambiaria"
            >
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              {rateError ? (
                <span className="text-rose-300 font-mono">
                  API Offline
                </span>
              ) : latestRate ? (
                <>
                  <span className="text-slate-400">
                    Tasa {latestRate.source}:
                  </span>
                  <span className="font-mono font-bold text-emerald-400">
                    Bs. {latestRate.rate_to_usd} / USD
                  </span>
                </>
              ) : (
                <span className="text-slate-400 font-mono">
                  {rateFetching ? "Consultando tasa..." : "Sin tasa activa"}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleGlobalRefresh}
              title="Sincronizar caché con servidor"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${rateFetching ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
};
