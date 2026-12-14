import React, { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import { createOrder } from "../../api/production";
import { InlineBanner } from "../../components/FeedbackStates";
import { Modal } from "../../components/Modal";
import {
  formatUsd,
  formatVes,
  type Client,
  type CreateProductionOrderItemPayload,
  type GarmentTemplate,
  type ProductionOrder,
} from "../../types/erp";

export interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  garments: GarmentTemplate[];
  activeRate?: string | null;
  onCreated?: (order: ProductionOrder) => void;
}

interface DraftLineItem {
  key: string;
  garment_template: string;
  measurement_profile: string;
  quantity: number;
  unit_price_usd: string;
  customization_notes: string;
}

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  isOpen,
  onClose,
  clients,
  garments,
  activeRate,
  onCreated,
}) => {
  const queryClient = useQueryClient();

  const defaultClientId = clients[0]?.id ?? "";
  const defaultGarment = garments[0];

  const [clientId, setClientId] = useState(defaultClientId);
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [lines, setLines] = useState<DraftLineItem[]>(() => [
    {
      key: "line-1",
      garment_template: defaultGarment?.id ?? "",
      measurement_profile: "",
      quantity: 10,
      unit_price_usd: defaultGarment?.base_price_usd ?? "45.00",
      customization_notes: "",
    },
  ]);

  const effectiveClientId = clientId || defaultClientId;
  const selectedClient = useMemo(
    () => clients.find((c) => c.id === effectiveClientId),
    [clients, effectiveClientId]
  );

  const availableProfiles = selectedClient?.measurement_profiles ?? [];

  const orderTotalUsd = useMemo(
    () =>
      lines.reduce((acc, line) => {
        const price = parseFloat(line.unit_price_usd || "0");
        return acc + (Number.isNaN(price) ? 0 : price * line.quantity);
      }, 0),
    [lines]
  );

  const createMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
      setFormError(null);
      setNotes("");
      onCreated?.(created);
      onClose();
    },
    onError: (err: unknown) => {
      setFormError(extractApiErrorMessage(err));
    },
  });

  const handleAddLine = () => {
    const g = garments[0];
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length}`,
        garment_template: g?.id ?? "",
        measurement_profile: "",
        quantity: 5,
        unit_price_usd: g?.base_price_usd ?? "40.00",
        customization_notes: "",
      },
    ]);
  };

  const handleRemoveLine = (key: string) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((l) => l.key !== key));
  };

  const updateLine = (key: string, patch: Partial<DraftLineItem>) => {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!effectiveClientId) {
      setFormError("Selecciona un cliente antes de crear la orden.");
      return;
    }

    const validItems: CreateProductionOrderItemPayload[] = [];
    for (const line of lines) {
      const garmentId = line.garment_template || garments[0]?.id;
      if (!garmentId) {
        setFormError("Cada ítem debe tener una prenda base seleccionada.");
        return;
      }
      if (line.quantity < 1) {
        setFormError("La cantidad mínima por línea es 1 unidad.");
        return;
      }
      const price = parseFloat(line.unit_price_usd);
      if (Number.isNaN(price) || price <= 0) {
        setFormError("El precio unitario en USD debe ser mayor a 0.");
        return;
      }
      validItems.push({
        garment_template: garmentId,
        measurement_profile: line.measurement_profile || null,
        quantity: line.quantity,
        unit_price_usd: price.toFixed(2),
        customization_notes: line.customization_notes.trim(),
      });
    }

    createMutation.mutate({
      client: effectiveClientId,
      due_date: dueDate || null,
      notes: notes.trim(),
      items: validItems,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Nueva Orden de Producción a Medida"
      subtitle="Se registrará inicialmente en estado DRAFT con código autogenerado (ORD-YYYY-XXXX)"
      size="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {formError && (
          <InlineBanner
            variant="error"
            message={formError}
            onDismiss={() => setFormError(null)}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-slate-300 font-medium mb-1">
              Cliente Solicitante *
            </label>
            <select
              required
              value={effectiveClientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setLines((prev) =>
                  prev.map((l) => ({ ...l, measurement_profile: "" }))
                );
              }}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
            >
              {clients.length === 0 && (
                <option value="">No hay clientes registrados</option>
              )}
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.tax_id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Fecha Compromiso Entrega
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* Dynamic Line Items */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Ítems de Confección ({lines.length})
            </span>
            <button
              type="button"
              onClick={handleAddLine}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold inline-flex items-center gap-1 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar Prenda
            </button>
          </div>

          <div className="space-y-3">
            {lines.map((line, index) => {
              const effectiveGarmentId =
                line.garment_template || garments[0]?.id || "";
              return (
                <div
                  key={line.key}
                  className="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-amber-400 font-semibold">
                      Línea #{index + 1}
                    </span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(line.key)}
                        className="text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 text-[11px]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Quitar
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block text-slate-400 mb-1">
                        Prenda Base (Catálogo BOM)
                      </label>
                      <select
                        value={effectiveGarmentId}
                        onChange={(e) => {
                          const found = garments.find(
                            (g) => g.id === e.target.value
                          );
                          updateLine(line.key, {
                            garment_template: e.target.value,
                            unit_price_usd:
                              found?.base_price_usd ?? line.unit_price_usd,
                          });
                        }}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        {garments.map((g) => (
                          <option key={g.id} value={g.id}>
                            [{g.sku}] {g.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-slate-400 mb-1">
                        Ficha de Medidas
                      </label>
                      <select
                        value={line.measurement_profile}
                        onChange={(e) =>
                          updateLine(line.key, {
                            measurement_profile: e.target.value,
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                      >
                        <option value="">Talla Estándar Lote</option>
                        {availableProfiles.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.person_name} ({p.standard_size})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-slate-400 mb-1">
                        Cantidad
                      </label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.key, {
                            quantity: Math.max(
                              1,
                              parseInt(e.target.value || "1", 10)
                            ),
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 font-mono text-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-slate-400 mb-1">
                        P. Unit (USD)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={line.unit_price_usd}
                        onChange={(e) =>
                          updateLine(line.key, {
                            unit_price_usd: e.target.value,
                          })
                        }
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 font-mono text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <input
                      type="text"
                      value={line.customization_notes}
                      onChange={(e) =>
                        updateLine(line.key, {
                          customization_notes: e.target.value,
                        })
                      }
                      placeholder="Detalles de personalización: bordado institucional, reflectivo 3M, velcro porta-rango..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white placeholder-slate-500"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-slate-300 font-medium mb-1">
            Instrucciones Generales de Planta
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observaciones de empaque, prioridad operativa o control de calidad..."
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white placeholder-slate-500"
          />
        </div>

        <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Total Estimado de la Orden
            </div>
            <div className="text-lg font-bold font-mono text-white">
              ${formatUsd(orderTotalUsd)} USD
              {activeRate && (
                <span className="text-xs font-normal text-emerald-400 ml-2">
                  (≈ Bs. {formatVes(orderTotalUsd, activeRate)} VES)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending || clients.length === 0}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold transition"
            >
              {createMutation.isPending
                ? "Guardando orden..."
                : "Registrar Orden (DRAFT)"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
