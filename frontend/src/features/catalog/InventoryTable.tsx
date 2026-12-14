import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, PackagePlus, Plus, Search } from "lucide-react";
import { createMaterial, patchMaterialStock } from "../../api/catalog";
import { extractApiErrorMessage } from "../../api/client";
import { EmptyState, InlineBanner } from "../../components/FeedbackStates";
import { Modal } from "../../components/Modal";
import { StockStatusBadge } from "../../components/StatusBadge";
import {
  MEASURE_UNIT_LABELS,
  erpKeys,
  formatUsd,
  formatVes,
  type MeasureUnit,
  type RawMaterial,
} from "../../types/erp";

export interface InventoryTableProps {
  materials: RawMaterial[];
  lowStockOnly: boolean;
  onToggleLowStock: (checked: boolean) => void;
  activeRate?: string | null;
}

export const InventoryTable: React.FC<InventoryTableProps> = ({
  materials,
  lowStockOnly,
  onToggleLowStock,
  activeRate,
}) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [restockTarget, setRestockTarget] = useState<RawMaterial | null>(null);
  const [restockAmount, setRestockAmount] = useState("50.000");
  const [feedback, setFeedback] = useState<{
    variant: "error" | "success";
    message: string;
  } | null>(null);

  // Create form state
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<MeasureUnit>("M");
  const [currentStock, setCurrentStock] = useState("100.000");
  const [minimumStock, setMinimumStock] = useState("25.000");
  const [unitCostUsd, setUnitCostUsd] = useState("6.50");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.sku.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
    );
  }, [materials, search]);

  const criticalItems = useMemo(
    () => materials.filter((m) => m.is_low_stock),
    [materials]
  );

  const createMutation = useMutation({
    mutationFn: createMaterial,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.materialAlerts });
      setCreateOpen(false);
      setSku("");
      setName("");
      setFeedback({
        variant: "success",
        message: `Insumo ${created.sku} registrado correctamente en almacén.`,
      });
    },
    onError: (err: unknown) => {
      setFeedback({ variant: "error", message: extractApiErrorMessage(err) });
    },
  });

  const restockMutation = useMutation({
    mutationFn: ({ id, newStock }: { id: string; newStock: string }) =>
      patchMaterialStock(id, newStock),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["materials"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.materialAlerts });
      setRestockTarget(null);
      setFeedback({
        variant: "success",
        message: `Inventario de ${updated.sku} actualizado a ${updated.current_stock} ${updated.unit}.`,
      });
    },
    onError: (err: unknown) => {
      setFeedback({ variant: "error", message: extractApiErrorMessage(err) });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      unit,
      current_stock: currentStock,
      minimum_stock: minimumStock,
      unit_cost_usd: unitCostUsd,
    });
  };

  const handleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const current = parseFloat(restockTarget.current_stock);
    const added = parseFloat(restockAmount);
    if (Number.isNaN(added) || added <= 0) {
      setFeedback({
        variant: "error",
        message: "La cantidad a reponer debe ser mayor a cero.",
      });
      return;
    }
    restockMutation.mutate({
      id: restockTarget.id,
      newStock: (current + added).toFixed(3),
    });
  };

  return (
    <div className="space-y-4">
      {criticalItems.length > 0 && (
        <div className="bg-rose-950/60 border border-rose-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong>
                Alerta de Punto de Reorden ({criticalItems.length} insumo
                {criticalItems.length > 1 ? "s" : ""} crítico
                {criticalItems.length > 1 ? "s" : ""}):
              </strong>{" "}
              {criticalItems.map((m) => m.sku).join(", ")}. Verifica
              disponibilidad antes de enviar órdenes a corte (
              <code>IN_CUTTING</code>).
            </div>
          </div>
          {!lowStockOnly && (
            <button
              type="button"
              onClick={() => onToggleLowStock(true)}
              className="px-3 py-1.5 rounded-lg bg-rose-900 hover:bg-rose-800 text-rose-100 text-xs font-semibold transition"
            >
              Ver Críticos
            </button>
          )}
        </div>
      )}

      {feedback && (
        <InlineBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo por SKU o descripción..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => onToggleLowStock(e.target.checked)}
              className="accent-amber-500"
            />
            Solo Stock Crítico (<code>?low_stock=true</code>)
          </label>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          Nuevo Insumo
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No hay materias primas para este filtro"
          description={
            lowStockOnly
              ? "Excelente: ningún insumo se encuentra en nivel crítico de reorden."
              : "Registra telas, hilos, cierres o herrajes tácticos en el almacén."
          }
        />
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950 text-slate-400">
                <tr>
                  <th className="text-left px-4 py-3">SKU</th>
                  <th className="text-left px-4 py-3">Materia Prima</th>
                  <th className="text-center px-4 py-3">Unidad</th>
                  <th className="text-right px-4 py-3">Stock Actual</th>
                  <th className="text-right px-4 py-3">Mínimo</th>
                  <th className="text-right px-4 py-3">Costo Unit.</th>
                  <th className="text-center px-4 py-3">Estado</th>
                  <th className="text-right px-4 py-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filtered.map((mat) => (
                  <tr
                    key={mat.id}
                    className={
                      mat.is_low_stock ? "bg-rose-950/20" : "hover:bg-slate-800/30"
                    }
                  >
                    <td className="px-4 py-3 font-mono font-bold text-amber-300">
                      {mat.sku}
                    </td>
                    <td className="px-4 py-3 text-slate-100 font-medium">
                      {mat.name}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-slate-400">
                      {mat.unit_display || MEASURE_UNIT_LABELS[mat.unit]}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-bold ${
                        mat.is_low_stock ? "text-rose-300" : "text-white"
                      }`}
                    >
                      {mat.current_stock}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-400">
                      {mat.minimum_stock}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">
                      <div>${formatUsd(mat.unit_cost_usd)}</div>
                      {activeRate && (
                        <div className="text-[10px] text-slate-500">
                          Bs. {formatVes(mat.unit_cost_usd, activeRate)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StockStatusBadge isLowStock={mat.is_low_stock} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setRestockTarget(mat)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 inline-flex items-center gap-1 transition"
                      >
                        <PackagePlus className="w-3.5 h-3.5 text-emerald-400" />
                        Reponer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Register New Raw Material */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Registrar Materia Prima / Insumo"
      >
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">SKU Único *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="TEL-CORDURA-BLK"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Unidad</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as MeasureUnit)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              >
                <option value="M">Metros (M)</option>
                <option value="U">Unidades (U)</option>
                <option value="S">Conos (S)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">
              Nombre Técnico del Insumo *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Cordura 1000D Impermeable Negra"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Stock Inicial</label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                value={currentStock}
                onChange={(e) => setCurrentStock(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Stock Mínimo</label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                value={minimumStock}
                onChange={(e) => setMinimumStock(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">
                Costo Unit. (USD)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={unitCostUsd}
                onChange={(e) => setUnitCostUsd(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
            >
              {createMutation.isPending ? "Guardando..." : "Guardar Insumo"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Quick Stock Replenishment */}
      <Modal
        isOpen={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Entrada de Almacén — ${restockTarget?.sku ?? ""}`}
        subtitle={restockTarget?.name}
        size="sm"
      >
        <form onSubmit={handleRestock} className="space-y-4 text-xs">
          <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 flex justify-between">
            <span className="text-slate-400">Disponible actual:</span>
            <strong className="font-mono text-white">
              {restockTarget?.current_stock} {restockTarget?.unit}
            </strong>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">
              Cantidad a Ingresar ({restockTarget?.unit}) *
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              required
              value={restockAmount}
              onChange={(e) => setRestockAmount(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRestockTarget(null)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={restockMutation.isPending}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
            >
              {restockMutation.isPending
                ? "Actualizando..."
                : "Confirmar Ingreso"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
