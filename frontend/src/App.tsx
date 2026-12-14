import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  FileText,
  Layers,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import type {
  OrderStatus,
  Payment,
  PaymentMethod,
  ProductionOrder,
} from "./types/erp";
import {
  createExchangeRate,
  createProductionOrder,
  fetchErpSnapshot,
  getQuotePdfUrl,
  getReceiptPdfUrl,
  registerPayment,
  STATUS_LABELS,
  transitionOrder,
  type DashboardSnapshot,
} from "./services/api";

type ActiveTab = "orders" | "catalog" | "clients" | "finance";

const STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  DRAFT: "bg-slate-800 text-slate-300 border-slate-700",
  QUOTED: "bg-sky-950/80 text-sky-300 border-sky-800",
  IN_CUTTING: "bg-amber-950/80 text-amber-300 border-amber-700",
  EMBROIDERY: "bg-purple-950/80 text-purple-300 border-purple-800",
  ASSEMBLY: "bg-indigo-950/80 text-indigo-300 border-indigo-800",
  QUALITY_CONTROL: "bg-teal-950/80 text-teal-300 border-teal-800",
  DELIVERED: "bg-emerald-950/80 text-emerald-300 border-emerald-700",
  CANCELLED: "bg-rose-950/80 text-rose-300 border-rose-800",
};

export function App() {
  const [tab, setTab] = useState<ActiveTab>("orders");
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Transition & Payment & New Order modals/forms
  const [transitionComment, setTransitionComment] = useState("");
  const [paymentModalOrder, setPaymentModalOrder] =
    useState<ProductionOrder | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payRate, setPayRate] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("ZELLE");
  const [payRef, setPayRef] = useState("");

  const [showNewOrderModal, setShowNewOrderModal] = useState(false);
  const [newOrderClient, setNewOrderClient] = useState("");
  const [newOrderGarment, setNewOrderGarment] = useState("");
  const [newOrderProfile, setNewOrderProfile] = useState("");
  const [newOrderQty, setNewOrderQty] = useState(10);
  const [newOrderDueDate, setNewOrderDueDate] = useState("2027-01-20");
  const [newOrderNotes, setNewOrderNotes] = useState("");
  const [newOrderCustom, setNewOrderCustom] = useState(
    "Bordado táctico pecho + velcro porta-rango"
  );

  const [newRateInput, setNewRateInput] = useState("");
  const [newRateSource, setNewRateSource] = useState<"BCV" | "Manual">("BCV");

  // Printable A4 preview modal when offline mirror is active
  const [printPreview, setPrintPreview] = useState<
    | { kind: "quote"; order: ProductionOrder }
    | { kind: "receipt"; payment: Payment; order: ProductionOrder | undefined }
    | null
  >(null);

  const loadData = async () => {
    const data = await fetchErpSnapshot();
    setSnapshot(data);
    if (!selectedOrderId && data.orders.length > 0) {
      setSelectedOrderId(data.orders[0].id);
    }
    if (!newOrderClient && data.clients.length > 0) {
      setNewOrderClient(data.clients[0].id);
    }
    if (!newOrderGarment && data.garments.length > 0) {
      setNewOrderGarment(data.garments[0].id);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const latestRate = snapshot?.rates[0];
  const activeRateNum = latestRate ? parseFloat(latestRate.rate_to_usd) : 52.45;

  const criticalMaterials = useMemo(
    () => snapshot?.materials.filter((m) => m.is_low_stock) ?? [],
    [snapshot]
  );

  const selectedOrder = useMemo(
    () =>
      snapshot?.orders.find((o) => o.id === selectedOrderId) ??
      snapshot?.orders[0] ??
      null,
    [snapshot, selectedOrderId]
  );

  const kpis = useMemo(() => {
    if (!snapshot) {
      return { portfolioUsd: "0.00", collectedUsd: "0.00", pendingUsd: "0.00" };
    }
    const activeOrders = snapshot.orders.filter((o) => o.status !== "CANCELLED");
    const portfolio = activeOrders.reduce(
      (acc, o) => acc + parseFloat(o.total_amount_usd),
      0
    );
    const collected = activeOrders.reduce(
      (acc, o) => acc + parseFloat(o.total_paid_usd),
      0
    );
    const pending = activeOrders.reduce(
      (acc, o) => acc + parseFloat(o.balance_due_usd),
      0
    );
    return {
      portfolioUsd: portfolio.toFixed(2),
      collectedUsd: collected.toFixed(2),
      pendingUsd: pending.toFixed(2),
    };
  }, [snapshot]);

  const notify = (msg: string, isError = false) => {
    if (isError) {
      setBannerError(msg);
      setBannerSuccess(null);
    } else {
      setBannerSuccess(msg);
      setBannerError(null);
    }
  };

  const handleTransition = async (
    order: ProductionOrder,
    target: OrderStatus
  ) => {
    try {
      const updated = await transitionOrder(
        order.id,
        target,
        transitionComment
      );
      setTransitionComment("");
      await loadData();
      setSelectedOrderId(updated.id);
      notify(
        `Orden ${updated.code} avanzada a ${STATUS_LABELS[target]}${
          target === "IN_CUTTING"
            ? " (explosión BOM verificada e inventario descontado atómicamente)."
            : "."
        }`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error de transición", true);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder) return;
    try {
      const created = await registerPayment({
        order: paymentModalOrder.id,
        amount_usd: payAmount,
        exchange_rate_applied: payRate,
        payment_method: payMethod,
        reference_code: payRef,
      });
      setPaymentModalOrder(null);
      setPayAmount("");
      setPayRate("");
      setPayRef("");
      await loadData();
      notify(
        `Recibo ${created.receipt_number} emitido por $${created.amount_usd} USD (Tasa congelada: Bs. ${created.exchange_rate_applied} -> Bs. ${created.amount_local_currency}).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error en abono", true);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createProductionOrder({
        client: newOrderClient,
        due_date: newOrderDueDate,
        notes: newOrderNotes,
        garment_template: newOrderGarment,
        measurement_profile: newOrderProfile || null,
        quantity: newOrderQty,
        customization_notes: newOrderCustom,
      });
      setShowNewOrderModal(false);
      setNewOrderNotes("");
      await loadData();
      setSelectedOrderId(created.id);
      notify(`Orden ${created.code} creada en estado DRAFT.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error creando orden", true);
    }
  };

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rate = await createExchangeRate({
        rate_to_usd: newRateInput,
        source: newRateSource,
      });
      setNewRateInput("");
      await loadData();
      notify(
        `Nueva tasa ${rate.source} vigente: 1 USD = Bs. ${rate.rate_to_usd} VES (los recibos históricos conservan su tasa congelada).`
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Error actualizando tasa", true);
    }
  };

  const handleOpenQuoteDocument = (order: ProductionOrder) => {
    if (snapshot?.isLiveBackend) {
      window.open(getQuotePdfUrl(order.id), "_blank", "noopener,noreferrer");
    } else {
      setPrintPreview({ kind: "quote", order });
    }
  };

  const handleOpenReceiptDocument = (payment: Payment) => {
    if (snapshot?.isLiveBackend) {
      window.open(getReceiptPdfUrl(payment.id), "_blank", "noopener,noreferrer");
    } else {
      const ord = snapshot?.orders.find((o) => o.id === payment.order);
      setPrintPreview({ kind: "receipt", payment, order: ord });
    }
  };

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm font-mono">
          <RefreshCw className="w-5 h-5 animate-spin text-amber-400" />
          Inicializando motor transaccional Tactical ERP Core...
        </div>
      </div>
    );
  }

  const filteredMaterials = lowStockOnly
    ? snapshot.materials.filter((m) => m.is_low_stock)
    : snapshot.materials;

  const clientForNewOrder = snapshot.clients.find(
    (c) => c.id === newOrderClient
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Industrial Command Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  TACTICAL ERP CORE
                </h1>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-amber-400 border border-slate-700">
                  v1.0 Transactional
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Manufactura a Medida · Explosión BOM · Tesorería Bimonetaria
                USD/VES
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs flex items-center gap-2">
              <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-400">Tasa {latestRate?.source}:</span>
              <span className="font-mono font-semibold text-emerald-400">
                Bs. {latestRate?.rate_to_usd} / USD
              </span>
            </div>

            <div
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                snapshot.isLiveBackend
                  ? "bg-emerald-950/60 border-emerald-800 text-emerald-300"
                  : "bg-amber-950/50 border-amber-800/80 text-amber-300"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  snapshot.isLiveBackend ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {snapshot.isLiveBackend
                ? "API Django 5 Conectada"
                : "Espejo Transaccional Local"}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto">
          {(
            [
              {
                id: "orders",
                label: "Órdenes & Máquina de Estados",
                icon: ClipboardList,
                badge: snapshot.orders.length,
              },
              {
                id: "catalog",
                label: "Insumos & Recetas BOM",
                icon: Layers,
                badge:
                  criticalMaterials.length > 0
                    ? `${criticalMaterials.length} Crítico`
                    : undefined,
                alert: criticalMaterials.length > 0,
              },
              {
                id: "clients",
                label: "Clientes & Antropometría",
                icon: Users,
                badge: snapshot.clients.length,
              },
              {
                id: "finance",
                label: "Tesorería & Recibos PDF",
                icon: DollarSign,
                badge: snapshot.payments.length,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition flex items-center gap-2 whitespace-nowrap ${
                  active
                    ? "border-amber-400 text-amber-300 bg-slate-800/40"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                      "alert" in item && item.alert
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
        {/* Top KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 uppercase tracking-wider">
              Cartera Activa Producción
            </div>
            <div className="mt-1 text-2xl font-bold font-mono text-white">
              ${kpis.portfolioUsd}{" "}
              <span className="text-xs font-normal text-slate-400">USD</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono">
              ≈ Bs. {(parseFloat(kpis.portfolioUsd) * activeRateNum).toFixed(2)}{" "}
              VES
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 uppercase tracking-wider">
              Abonos Recaudados
            </div>
            <div className="mt-1 text-2xl font-bold font-mono text-emerald-400">
              ${kpis.collectedUsd}{" "}
              <span className="text-xs font-normal text-slate-400">USD</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {snapshot.payments.length} recibos con tasa congelada
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 uppercase tracking-wider">
              Cuentas por Cobrar
            </div>
            <div className="mt-1 text-2xl font-bold font-mono text-amber-400">
              ${kpis.pendingUsd}{" "}
              <span className="text-xs font-normal text-slate-400">USD</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono">
              ≈ Bs. {(parseFloat(kpis.pendingUsd) * activeRateNum).toFixed(2)}{" "}
              VES
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400 uppercase tracking-wider">
              Alertas de Almacén BOM
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span
                className={`text-2xl font-bold font-mono ${
                  criticalMaterials.length > 0
                    ? "text-rose-400"
                    : "text-emerald-400"
                }`}
              >
                {criticalMaterials.length}
              </span>
              <span className="text-xs text-slate-400">
                insumos bajo stock mínimo
              </span>
            </div>
            {criticalMaterials[0] && (
              <div className="mt-1 text-xs text-rose-300 truncate">
                Crítico: {criticalMaterials[0].sku} (
                {criticalMaterials[0].current_stock}{" "}
                {criticalMaterials[0].unit})
              </div>
            )}
          </div>
        </section>

        {/* Feedback Banners */}
        {bannerError && (
          <div className="bg-rose-950/70 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl flex items-start justify-between gap-3 text-sm">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <span>{bannerError}</span>
            </div>
            <button onClick={() => setBannerError(null)}>
              <X className="w-4 h-4 text-rose-300" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div className="bg-emerald-950/70 border border-emerald-700 text-emerald-200 px-4 py-3 rounded-xl flex items-start justify-between gap-3 text-sm">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <span>{bannerSuccess}</span>
            </div>
            <button onClick={() => setBannerSuccess(null)}>
              <X className="w-4 h-4 text-emerald-300" />
            </button>
          </div>
        )}

        {/* TAB 1: PRODUCTION ORDERS & DETERMINISTIC STATE MACHINE */}
        {tab === "orders" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Orders List */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  Órdenes de Producción
                </h2>
                <button
                  onClick={() => setShowNewOrderModal(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nueva Orden
                </button>
              </div>

              {snapshot.orders.map((ord) => {
                const isSelected = selectedOrder?.id === ord.id;
                return (
                  <div
                    key={ord.id}
                    onClick={() => setSelectedOrderId(ord.id)}
                    className={`cursor-pointer rounded-xl border p-4 transition ${
                      isSelected
                        ? "bg-slate-900 border-amber-500/70 shadow-lg shadow-amber-500/5"
                        : "bg-slate-900/50 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-amber-300">
                        {ord.code}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${
                          STATUS_BADGE_CLASSES[ord.status]
                        }`}
                      >
                        {STATUS_LABELS[ord.status]}
                      </span>
                    </div>
                    <div className="mt-1.5 font-medium text-sm text-white">
                      {ord.client_name}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        Total:{" "}
                        <strong className="font-mono text-slate-200">
                          ${ord.total_amount_usd}
                        </strong>
                      </span>
                      <span>
                        Saldo:{" "}
                        <strong className="font-mono text-amber-300">
                          ${ord.balance_due_usd}
                        </strong>
                      </span>
                      <span
                        className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${
                          ord.payment_status === "PAID"
                            ? "bg-emerald-950 text-emerald-300"
                            : ord.payment_status === "PARTIAL"
                            ? "bg-amber-950 text-amber-300"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {ord.payment_status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Order Detail Inspector */}
            <div className="lg:col-span-7">
              {selectedOrder ? (
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-bold font-mono text-white">
                          {selectedOrder.code}
                        </h3>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE_CLASSES[selectedOrder.status]
                          }`}
                        >
                          {STATUS_LABELS[selectedOrder.status]}
                        </span>
                        {selectedOrder.stock_deducted && (
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800">
                            BOM Descontado
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 mt-1">
                        {selectedOrder.client_name} · RIF{" "}
                        <span className="font-mono text-slate-400">
                          {selectedOrder.client_tax_id}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleOpenQuoteDocument(selectedOrder)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-sky-400" />
                        Cotización PDF
                      </button>
                      {parseFloat(selectedOrder.balance_due_usd) > 0 &&
                        selectedOrder.status !== "CANCELLED" && (
                          <button
                            onClick={() => {
                              setPaymentModalOrder(selectedOrder);
                              setPayAmount(selectedOrder.balance_due_usd);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
                          >
                            <DollarSign className="w-3.5 h-3.5" />
                            Registrar Abono
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Deterministic State Machine Controls */}
                  <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-4 space-y-3">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Máquina de Estados Determinista (@transaction.atomic)
                    </div>
                    {selectedOrder.allowed_next_statuses.length > 0 ? (
                      <>
                        <input
                          type="text"
                          value={transitionComment}
                          onChange={(e) => setTransitionComment(e.target.value)}
                          placeholder="Comentario de auditoría para OrderStatusLog (opcional)..."
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                        />
                        <div className="flex flex-wrap gap-2">
                          {selectedOrder.allowed_next_statuses.map((nextSt) => (
                            <button
                              key={nextSt}
                              onClick={() =>
                                handleTransition(selectedOrder, nextSt)
                              }
                              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                                nextSt === "CANCELLED"
                                  ? "bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-800"
                                  : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                              }`}
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                              Pasar a {STATUS_LABELS[nextSt]}
                              {nextSt === "IN_CUTTING" &&
                                !selectedOrder.stock_deducted &&
                                " (Descontar BOM)"}
                            </button>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Esta orden alcanzó un estado terminal (
                        {STATUS_LABELS[selectedOrder.status]}).
                      </p>
                    )}
                  </div>

                  {/* Line Items */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Ítems de Confección &amp; Asignación Antropométrica
                    </h4>
                    <div className="overflow-x-auto border border-slate-800 rounded-lg">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-950 text-slate-400">
                          <tr>
                            <th className="text-left px-3 py-2">Prenda</th>
                            <th className="text-left px-3 py-2">
                              Operador / Talla
                            </th>
                            <th className="text-right px-3 py-2">Cant.</th>
                            <th className="text-right px-3 py-2">P. Unit</th>
                            <th className="text-right px-3 py-2">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800">
                          {selectedOrder.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2.5">
                                <div className="font-mono text-[11px] text-amber-400">
                                  {item.garment_sku}
                                </div>
                                <div className="font-medium text-slate-200">
                                  {item.garment_name}
                                </div>
                                {item.customization_notes && (
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    {item.customization_notes}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-slate-300">
                                <span className="font-mono font-semibold text-white">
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
                                ${item.unit_price_usd}
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono font-semibold text-white">
                                ${item.line_total_usd}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Immutable Audit Trail */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Bitácora Inmutable de Estados (OrderStatusLog)
                    </h4>
                    {selectedOrder.status_logs.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Sin transiciones registradas aún (creada en DRAFT).
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {selectedOrder.status_logs.map((log) => (
                          <div
                            key={log.id}
                            className="bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
                          >
                            <div>
                              <span className="font-mono text-slate-400">
                                {log.from_status}
                              </span>{" "}
                              <span className="text-amber-400">→</span>{" "}
                              <span className="font-mono font-semibold text-amber-300">
                                {log.to_status}
                              </span>
                              {log.comment && (
                                <span className="text-slate-300 ml-2">
                                  — {log.comment}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-mono text-slate-500">
                              {log.changed_by_username} ·{" "}
                              {new Date(log.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* TAB 2: RAW MATERIALS & GARMENT BOM */}
        {tab === "catalog" && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Package className="w-4 h-4 text-amber-400" />
                    Almacén de Materia Prima e Insumos
                  </h2>
                  <p className="text-xs text-slate-400">
                    Bloqueo pesimista <code>select_for_update()</code> durante
                    transiciones a corte
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs cursor-pointer bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg">
                  <input
                    type="checkbox"
                    checked={lowStockOnly}
                    onChange={(e) => setLowStockOnly(e.target.checked)}
                    className="accent-amber-500"
                  />
                  Filtrar solo Stock Crítico (<code>?low_stock=true</code>)
                </label>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-950 text-slate-400">
                    <tr>
                      <th className="text-left px-3 py-2.5">SKU</th>
                      <th className="text-left px-3 py-2.5">Insumo</th>
                      <th className="text-center px-3 py-2.5">Unidad</th>
                      <th className="text-right px-3 py-2.5">Stock Actual</th>
                      <th className="text-right px-3 py-2.5">Stock Mínimo</th>
                      <th className="text-right px-3 py-2.5">Costo USD</th>
                      <th className="text-center px-3 py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {filteredMaterials.map((mat) => (
                      <tr key={mat.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold text-amber-300">
                          {mat.sku}
                        </td>
                        <td className="px-3 py-2.5 text-slate-200">
                          {mat.name}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-slate-400">
                          {mat.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">
                          {mat.current_stock}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-400">
                          {mat.minimum_stock}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          ${mat.unit_cost_usd}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {mat.is_low_stock ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-700 text-[11px] font-semibold">
                              REORDEN CRÍTICO
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px]">
                              Óptimo
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Garment Templates + BOM Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {snapshot.garments.map((g) => (
                <div
                  key={g.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-400">
                        {g.sku}
                      </span>
                      <span className="font-mono text-sm font-bold text-emerald-400">
                        ${g.base_price_usd} USD
                      </span>
                    </div>
                    <h3 className="font-semibold text-sm text-white mt-1">
                      {g.name}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {g.description}
                    </p>
                  </div>

                  <div className="border-t border-slate-800 pt-3">
                    <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold mb-2">
                      Bill of Materials (Consumo por 1 Prenda)
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {g.bom_items.map((b) => (
                        <li
                          key={b.id}
                          className="flex items-center justify-between text-slate-300"
                        >
                          <span className="truncate pr-2">
                            <code className="text-amber-300">
                              {b.raw_material_sku}
                            </code>
                          </span>
                          <span className="font-mono text-slate-200 shrink-0">
                            {b.quantity_required} {b.raw_material_unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex justify-between text-xs text-slate-400">
                      <span>Costo Insumos BOM:</span>
                      <span className="font-mono text-slate-200">
                        ${g.estimated_material_cost_usd} USD
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: CLIENTS & ANTHROPOMETRIC PROFILES */}
        {tab === "clients" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {snapshot.clients.map((client) => (
              <div
                key={client.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                      {client.client_type}
                    </span>
                    <h3 className="text-base font-bold text-white mt-1.5">
                      {client.name}
                    </h3>
                    <p className="text-xs text-slate-400 font-mono">
                      RIF: {client.tax_id} · {client.phone}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {client.address}
                    </p>
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-3 space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-amber-400" />
                    Fichas Antropométricas ({client.measurement_profiles.length}
                    )
                  </div>
                  {client.measurement_profiles.map((p) => (
                    <div
                      key={p.id}
                      className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-slate-100">
                          {p.person_name}
                        </strong>
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono font-bold">
                          Talla {p.standard_size}
                        </span>
                      </div>
                      <div className="text-slate-400">
                        {p.role_or_department}
                      </div>
                      <div className="grid grid-cols-5 gap-1.5 pt-1 font-mono text-[11px] text-center">
                        <div className="bg-slate-900 rounded p-1">
                          <div className="text-slate-500">Pecho</div>
                          <div>{p.chest_cm}</div>
                        </div>
                        <div className="bg-slate-900 rounded p-1">
                          <div className="text-slate-500">Cintura</div>
                          <div>{p.waist_cm}</div>
                        </div>
                        <div className="bg-slate-900 rounded p-1">
                          <div className="text-slate-500">Cadera</div>
                          <div>{p.hip_cm}</div>
                        </div>
                        <div className="bg-slate-900 rounded p-1">
                          <div className="text-slate-500">Manga</div>
                          <div>{p.sleeve_length_cm}</div>
                        </div>
                        <div className="bg-slate-900 rounded p-1">
                          <div className="text-slate-500">Entrep.</div>
                          <div>{p.inseam_cm}</div>
                        </div>
                      </div>
                      {p.notes && (
                        <div className="text-[11px] text-amber-300/80 pt-1">
                          Nota: {p.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: MULTI-CURRENCY TREASURY & PAYMENTS */}
        {tab === "finance" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Mesa de Cambio USD / VES
              </h2>
              <form onSubmit={handleUpdateRate} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Nueva Tasa (VES por 1 USD)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={newRateInput}
                    onChange={(e) => setNewRateInput(e.target.value)}
                    placeholder="Ej: 53.2500"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Fuente Oficial
                  </label>
                  <select
                    value={newRateSource}
                    onChange={(e) =>
                      setNewRateSource(e.target.value as "BCV" | "Manual")
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="BCV">BCV (Banco Central)</option>
                    <option value="Manual">Tasa Manual Operativa</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                >
                  Publicar Tasa Vigente
                </button>
              </form>

              <div className="border-t border-slate-800 pt-3 space-y-2">
                <div className="text-xs font-semibold text-slate-400">
                  Historial Reciente
                </div>
                {snapshot.rates.map((r, idx) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between text-xs bg-slate-950 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    <div>
                      <span className="font-mono font-bold text-emerald-400">
                        Bs. {r.rate_to_usd}
                      </span>
                      <span className="text-slate-400 ml-2">({r.source})</span>
                    </div>
                    {idx === 0 && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300">
                        VIGENTE
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-xl p-5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white mb-4">
                Libro Mayor de Abonos &amp; Recibos Oficiales
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-950 text-slate-400">
                    <tr>
                      <th className="text-left px-3 py-2.5">Recibo</th>
                      <th className="text-left px-3 py-2.5">Orden / Cliente</th>
                      <th className="text-right px-3 py-2.5">Abono USD</th>
                      <th className="text-right px-3 py-2.5">Tasa Congelada</th>
                      <th className="text-right px-3 py-2.5">Monto VES</th>
                      <th className="text-right px-3 py-2.5">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {snapshot.payments.map((pay) => (
                      <tr key={pay.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold text-emerald-300">
                          {pay.receipt_number}
                          <div className="text-[10px] text-slate-500">
                            {pay.payment_method_display}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-amber-300">
                            {pay.order_code}
                          </div>
                          <div className="text-slate-400 truncate max-w-[190px]">
                            {pay.client_name}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-white">
                          ${pay.amount_usd}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-300">
                          {pay.exchange_rate_applied}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-emerald-300">
                          Bs. {pay.amount_local_currency}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            onClick={() => handleOpenReceiptDocument(pay)}
                            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1"
                          >
                            <Printer className="w-3 h-3 text-emerald-400" />
                            Recibo
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: REGISTER FRACTIONAL PAYMENT */}
      {paymentModalOrder && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white">
                Registrar Abono — {paymentModalOrder.code}
              </h3>
              <button onClick={() => setPaymentModalOrder(null)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-xs flex justify-between">
              <span className="text-slate-400">Saldo Pendiente Máximo:</span>
              <strong className="font-mono text-amber-300">
                ${paymentModalOrder.balance_due_usd} USD
              </strong>
            </div>
            <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">
                  Monto a Abonar (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Tasa Aplicada (Vacío = congelar vigente Bs.{" "}
                  {latestRate?.rate_to_usd})
                </label>
                <input
                  type="number"
                  step="0.0001"
                  value={payRate}
                  onChange={(e) => setPayRate(e.target.value)}
                  placeholder={`Automática: ${latestRate?.rate_to_usd}`}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Método</label>
                  <select
                    value={payMethod}
                    onChange={(e) =>
                      setPayMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="ZELLE">Zelle (USD)</option>
                    <option value="CASH_USD">Efectivo USD</option>
                    <option value="WIRE_TRANSFER">Transferencia</option>
                    <option value="MOBILE_PAYMENT">Pago Móvil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Referencia
                  </label>
                  <input
                    type="text"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Ej: ZLL-882910"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Confirmar &amp; Congelar Tasa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE NEW PRODUCTION ORDER */}
      {showNewOrderModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white">
                Nueva Orden de Producción a Medida
              </h3>
              <button onClick={() => setShowNewOrderModal(false)}>
                <X className="w-4 h-4 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Cliente</label>
                <select
                  value={newOrderClient}
                  onChange={(e) => {
                    setNewOrderClient(e.target.value);
                    setNewOrderProfile("");
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  {snapshot.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.tax_id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-400 mb-1">
                    Prenda Base (con receta BOM)
                  </label>
                  <select
                    value={newOrderGarment}
                    onChange={(e) => setNewOrderGarment(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    {snapshot.garments.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.sku} — {g.name} (${g.base_price_usd})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Cantidad</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newOrderQty}
                    onChange={(e) =>
                      setNewOrderQty(parseInt(e.target.value || "1", 10))
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">
                    Ficha Antropométrica (Opcional)
                  </label>
                  <select
                    value={newOrderProfile}
                    onChange={(e) => setNewOrderProfile(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="">Lote Talla Estándar</option>
                    {clientForNewOrder?.measurement_profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.person_name} ({p.standard_size})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">
                    Fecha Compromiso
                  </label>
                  <input
                    type="date"
                    value={newOrderDueDate}
                    onChange={(e) => setNewOrderDueDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Personalización (Bordados / Reflectivos)
                </label>
                <input
                  type="text"
                  value={newOrderCustom}
                  onChange={(e) => setNewOrderCustom(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Notas de Orden
                </label>
                <input
                  type="text"
                  value={newOrderNotes}
                  onChange={(e) => setNewOrderNotes(e.target.value)}
                  placeholder="Instrucciones especiales para taller..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewOrderModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
                >
                  Crear Orden (DRAFT)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: A4 PRINTABLE DOCUMENT PREVIEW (MIRRORS WEASYPRINT TEMPLATES) */}
      {printPreview && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
              <div>
                <h3 className="text-lg font-bold uppercase">
                  Tactical &amp; Industrial Garments C.A.
                </h3>
                <p className="text-xs text-slate-600">
                  RIF: J-41290874-5 · Zona Industrial II, Galpón 14, Valencia
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block bg-slate-900 text-white text-[10px] font-bold uppercase px-2.5 py-1 rounded">
                  {printPreview.kind === "quote"
                    ? "Cotización Formal A4"
                    : "Recibo Oficial de Abono"}
                </span>
                <div className="font-mono font-bold text-base text-amber-700 mt-1">
                  {printPreview.kind === "quote"
                    ? printPreview.order.code
                    : printPreview.payment.receipt_number}
                </div>
              </div>
            </div>

            {printPreview.kind === "quote" ? (
              <>
                <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-3 rounded border border-slate-200">
                  <div>
                    <div className="font-bold text-slate-700">Cliente</div>
                    <div>{printPreview.order.client_name}</div>
                    <div className="font-mono">
                      RIF: {printPreview.order.client_tax_id}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-slate-700">
                      Tasa Referencial ({latestRate?.source})
                    </div>
                    <div className="font-mono">
                      1 USD = Bs. {latestRate?.rate_to_usd} VES
                    </div>
                    <div>Estado: {printPreview.order.status_display}</div>
                  </div>
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="text-left p-2">SKU / Prenda</th>
                      <th className="text-center p-2">Talla</th>
                      <th className="text-right p-2">Cant.</th>
                      <th className="text-right p-2">P. Unit</th>
                      <th className="text-right p-2">Subtotal USD / VES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {printPreview.order.items.map((it) => (
                      <tr key={it.id}>
                        <td className="p-2">
                          <strong className="font-mono">{it.garment_sku}</strong>{" "}
                          — {it.garment_name}
                        </td>
                        <td className="p-2 text-center font-mono">
                          {it.measurement_size ?? "STD"}
                        </td>
                        <td className="p-2 text-right font-mono">
                          {it.quantity}
                        </td>
                        <td className="p-2 text-right font-mono">
                          ${it.unit_price_usd}
                        </td>
                        <td className="p-2 text-right font-mono">
                          <strong>${it.line_total_usd}</strong>
                          <div className="text-[11px] text-slate-500">
                            Bs.{" "}
                            {(
                              parseFloat(it.line_total_usd) * activeRateNum
                            ).toFixed(2)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="bg-slate-900 text-white p-3 rounded flex justify-between items-center text-sm font-mono">
                  <span>TOTAL COTIZACIÓN:</span>
                  <strong>
                    ${printPreview.order.total_amount_usd} USD / Bs.{" "}
                    {(
                      parseFloat(printPreview.order.total_amount_usd) *
                      activeRateNum
                    ).toFixed(2)}{" "}
                    VES
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div className="bg-emerald-50 border border-emerald-300 rounded-lg p-4 flex justify-between items-center">
                  <div>
                    <div className="text-[11px] uppercase font-bold text-emerald-800">
                      Abono Verificado
                    </div>
                    <div className="text-xl font-bold font-mono text-emerald-950">
                      ${printPreview.payment.amount_usd} USD
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-emerald-900">
                    <div>
                      Equivalente:{" "}
                      <strong>
                        Bs. {printPreview.payment.amount_local_currency} VES
                      </strong>
                    </div>
                    <div>
                      Tasa Congelada: 1 USD = Bs.{" "}
                      {printPreview.payment.exchange_rate_applied}
                    </div>
                  </div>
                </div>
                <div className="text-xs space-y-1.5 border border-slate-200 rounded p-3">
                  <div>
                    <strong>Cliente:</strong> {printPreview.payment.client_name}
                  </div>
                  <div>
                    <strong>Orden Asociada:</strong>{" "}
                    <span className="font-mono">
                      {printPreview.payment.order_code}
                    </span>
                  </div>
                  <div>
                    <strong>Método &amp; Referencia:</strong>{" "}
                    {printPreview.payment.payment_method_display} (
                    {printPreview.payment.reference_code || "Caja"})
                  </div>
                  <div>
                    <strong>Saldo Pendiente Restante en la Orden:</strong>{" "}
                    <span className="font-mono font-bold text-amber-700">
                      ${printPreview.order?.balance_due_usd ??
                        printPreview.payment.order_balance_due_usd}{" "}
                      USD
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-between items-center pt-2">
              <span className="text-[11px] text-slate-500">
                En producción con Docker, WeasyPrint descarga el archivo binario{" "}
                <code>application/pdf</code> directamente desde{" "}
                <code>/api/v1/</code>.
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir A4
                </button>
                <button
                  onClick={() => setPrintPreview(null)}
                  className="px-3 py-1.5 rounded bg-slate-200 text-slate-800 text-xs font-semibold"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
