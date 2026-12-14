import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Layers, Plus, Trash2 } from "lucide-react";
import { createGarment } from "../../api/catalog";
import { extractApiErrorMessage } from "../../api/client";
import { EmptyState, InlineBanner } from "../../components/FeedbackStates";
import { Modal } from "../../components/Modal";
import {
  erpKeys,
  formatUsd,
  formatVes,
  type GarmentTemplate,
  type RawMaterial,
} from "../../types/erp";

export interface GarmentsCatalogProps {
  garments: GarmentTemplate[];
  materials: RawMaterial[];
  activeRate?: string | null;
}

export const GarmentsCatalog: React.FC<GarmentsCatalogProps> = ({
  garments,
  materials,
  activeRate,
}) => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [basePriceUsd, setBasePriceUsd] = useState("55.00");
  const [bomRows, setBomRows] = useState<
    Array<{ key: string; raw_material: string; quantity_required: string }>
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: createGarment,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.garments });
      setModalOpen(false);
      setSku("");
      setName("");
      setDescription("");
      setBomRows([]);
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  const handleOpenModal = () => {
    if (bomRows.length === 0 && materials[0]) {
      setBomRows([
        {
          key: "bom-init",
          raw_material: materials[0].id,
          quantity_required: "1.500",
        },
      ]);
    }
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    createMutation.mutate({
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
      base_price_usd: basePriceUsd,
      bom_items: bomRows
        .filter((r) => Boolean(r.raw_material))
        .map((r) => ({
          raw_material: r.raw_material,
          quantity_required: r.quantity_required,
        })),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-400" />
            Catálogo de Prendas Base &amp; Recetas BOM ({garments.length})
          </h3>
          <p className="text-xs text-slate-400">
            Consumo exacto por unidad descontado automáticamente al ingresar una
            orden en corte (<code>IN_CUTTING</code>)
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenModal}
          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition"
        >
          <Plus className="w-4 h-4" />
          Nueva Prenda + BOM
        </button>
      </div>

      {garments.length === 0 ? (
        <EmptyState
          title="Catálogo de prendas vacío"
          description="Define prendas base y su receta Bill of Materials para cotizar órdenes."
          actionLabel="Crear Prenda Base"
          onAction={handleOpenModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {garments.map((garment) => {
            const sale = parseFloat(garment.base_price_usd || "0");
            const cost = parseFloat(garment.estimated_material_cost_usd || "0");
            const marginPct =
              sale > 0 ? Math.max(0, ((sale - cost) / sale) * 100) : 0;

            return (
              <div
                key={garment.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      {garment.sku}
                    </span>
                    <div className="text-right">
                      <div className="font-mono text-sm font-bold text-emerald-400">
                        ${formatUsd(garment.base_price_usd)} USD
                      </div>
                      {activeRate && (
                        <div className="text-[11px] font-mono text-slate-500">
                          Bs. {formatVes(garment.base_price_usd, activeRate)}
                        </div>
                      )}
                    </div>
                  </div>

                  <h4 className="text-sm font-bold text-white mt-2.5">
                    {garment.name}
                  </h4>
                  {garment.description && (
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {garment.description}
                    </p>
                  )}
                </div>

                <div className="border-t border-slate-800 pt-3 space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Bill of Materials ({garment.bom_items.length} insumos)
                  </div>

                  {garment.bom_items.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Sin insumos asociados.
                    </p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {garment.bom_items.map((item) => (
                        <li
                          key={item.id}
                          className="bg-slate-950/70 border border-slate-800/90 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-mono text-[11px] text-amber-300">
                              {item.raw_material_sku}
                            </span>
                            <div className="text-[11px] text-slate-400 truncate">
                              {item.raw_material_name}
                            </div>
                          </div>
                          <span className="font-mono font-semibold text-white shrink-0">
                            {item.quantity_required} {item.raw_material_unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="pt-2 border-t border-slate-800/70 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Costo BOM:{" "}
                      <strong className="font-mono text-slate-200">
                        ${formatUsd(garment.estimated_material_cost_usd)}
                      </strong>
                    </span>
                    <span className="font-mono text-[11px] text-emerald-400">
                      Margen Bruto {marginPct.toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Nueva Prenda Base con Receta BOM"
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <InlineBanner
              variant="error"
              message={errorMsg}
              onDismiss={() => setErrorMsg(null)}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">SKU Prenda *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="GAR-TAC-VEST"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-300 mb-1">
                Nombre Comercial *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Chaleco Porta-Placas Modular MOLLE"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">
                Precio Base (USD) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={basePriceUsd}
                onChange={(e) => setBasePriceUsd(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-300 mb-1">
                Especificación Técnica
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Costura reforzada doble aguja, sistema láser MOLLE..."
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-300">
                Líneas de Bill of Materials (por 1 prenda)
              </span>
              <button
                type="button"
                disabled={materials.length === 0}
                onClick={() =>
                  setBomRows((prev) => [
                    ...prev,
                    {
                      key: `bom-${Date.now()}`,
                      raw_material: materials[0]?.id ?? "",
                      quantity_required: "1.000",
                    },
                  ])
                }
                className="px-2.5 py-1 rounded bg-slate-800 text-amber-300 font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Añadir Insumo
              </button>
            </div>

            {bomRows.map((row) => (
              <div key={row.key} className="flex items-center gap-2">
                <select
                  value={row.raw_material}
                  onChange={(e) =>
                    setBomRows((prev) =>
                      prev.map((r) =>
                        r.key === row.key
                          ? { ...r, raw_material: e.target.value }
                          : r
                      )
                    )
                  }
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      [{m.sku}] {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={row.quantity_required}
                  onChange={(e) =>
                    setBomRows((prev) =>
                      prev.map((r) =>
                        r.key === row.key
                          ? { ...r, quantity_required: e.target.value }
                          : r
                      )
                    )
                  }
                  className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 font-mono text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setBomRows((prev) => prev.filter((r) => r.key !== row.key))
                  }
                  className="p-2 text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold"
            >
              {createMutation.isPending ? "Guardando..." : "Guardar Prenda"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
