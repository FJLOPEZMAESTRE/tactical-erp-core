import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Ruler, Trash2, X } from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import {
  createMeasurement,
  deleteMeasurement,
  fetchMeasurements,
} from "../../api/clients";
import {
  EmptyState,
  InlineBanner,
  LoadingState,
} from "../../components/FeedbackStates";
import {
  STANDARD_SIZES,
  erpKeys,
  type Client,
  type StandardSize,
} from "../../types/erp";

export interface MeasurementsDrawerProps {
  client: Client | null;
  onClose: () => void;
}

export const MeasurementsDrawer: React.FC<MeasurementsDrawerProps> = ({
  client,
  onClose,
}) => {
  const queryClient = useQueryClient();
  const [personName, setPersonName] = useState("");
  const [roleOrDept, setRoleOrDept] = useState("");
  const [standardSize, setStandardSize] = useState<StandardSize>("L");
  const [chestCm, setChestCm] = useState("104.0");
  const [waistCm, setWaistCm] = useState("90.0");
  const [hipCm, setHipCm] = useState("102.0");
  const [sleeveCm, setSleeveCm] = useState("63.5");
  const [inseamCm, setInseamCm] = useState("80.0");
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: profiles, isLoading } = useQuery({
    queryKey: erpKeys.measurements(client?.id),
    queryFn: () => fetchMeasurements({ client: client!.id }),
    enabled: Boolean(client?.id),
  });

  const createMutation = useMutation({
    mutationFn: createMeasurement,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["clients"] });
      void queryClient.invalidateQueries({ queryKey: ["measurements"] });
      setPersonName("");
      setRoleOrDept("");
      setNotes("");
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMeasurement,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["clients"] });
      void queryClient.invalidateQueries({ queryKey: ["measurements"] });
    },
    onError: (err: unknown) => {
      setErrorMsg(extractApiErrorMessage(err));
    },
  });

  if (!client) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!personName.trim()) {
      setErrorMsg("El nombre de la persona u operador es obligatorio.");
      return;
    }
    createMutation.mutate({
      client: client.id,
      person_name: personName.trim(),
      role_or_department: roleOrDept.trim(),
      standard_size: standardSize,
      chest_cm: chestCm,
      waist_cm: waistCm,
      hip_cm: hipCm,
      sleeve_length_cm: sleeveCm,
      inseam_cm: inseamCm,
      notes: notes.trim(),
    });
  };

  const list = profiles ?? client.measurement_profiles ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fichas antropométricas de ${client.name}`}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-slate-900 border-l border-slate-800 h-full flex flex-col">
        <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold uppercase tracking-wider">
              <Ruler className="w-4 h-4" />
              Fichas Antropométricas
            </div>
            <h3 className="text-base font-bold text-white mt-1">
              {client.name}
            </h3>
            <p className="text-xs text-slate-400 font-mono">
              RIF: {client.tax_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {errorMsg && (
            <InlineBanner
              variant="error"
              message={errorMsg}
              onDismiss={() => setErrorMsg(null)}
            />
          )}

          {/* Create New Measurement Card Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="font-semibold text-slate-200 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-amber-400" />
              Registrar Nueva Toma de Medidas (cm)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-slate-400 mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Ej: Sgto. Marcos Pérez"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Talla Estándar
                </label>
                <select
                  value={standardSize}
                  onChange={(e) =>
                    setStandardSize(e.target.value as StandardSize)
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono"
                >
                  {STANDARD_SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">
                Cargo / Unidad Operativa
              </label>
              <input
                type="text"
                value={roleOrDept}
                onChange={(e) => setRoleOrDept(e.target.value)}
                placeholder="Ej: Brigada Motorizada / Mantenimiento Planta"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { label: "Pecho", val: chestCm, set: setChestCm },
                { label: "Cintura", val: waistCm, set: setWaistCm },
                { label: "Cadera", val: hipCm, set: setHipCm },
                { label: "Manga", val: sleeveCm, set: setSleeveCm },
                { label: "Entrepierna", val: inseamCm, set: setInseamCm },
              ].map((dim) => (
                <div key={dim.label}>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {dim.label} (cm)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="5"
                    required
                    value={dim.val}
                    onChange={(e) => dim.set(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 font-mono text-white"
                  />
                </div>
              ))}
            </div>

            <div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observaciones de patronaje (holgura radio, largo especial...)"
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white placeholder-slate-500"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold transition"
              >
                {createMutation.isPending
                  ? "Guardando ficha..."
                  : "Guardar Ficha Antropométrica"}
              </button>
            </div>
          </form>

          {/* Existing Profiles */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Personal Registrado ({list.length})
            </h4>

            {isLoading ? (
              <LoadingState label="Consultando fichas del cliente..." rows={2} />
            ) : list.length === 0 ? (
              <EmptyState
                title="Sin fichas antropométricas"
                description="Registra las medidas del personal arriba para asignarlas en las órdenes de producción."
              />
            ) : (
              list.map((p) => (
                <div
                  key={p.id}
                  className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 text-xs space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-white text-sm">
                        {p.person_name}
                      </div>
                      {p.role_or_department && (
                        <div className="text-slate-400">
                          {p.role_or_department}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono font-bold">
                        Talla {p.standard_size}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(p.id)}
                        title="Eliminar ficha"
                        className="p-1 text-slate-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 font-mono text-[11px] text-center pt-1">
                    <div className="bg-slate-900 rounded p-1.5">
                      <div className="text-slate-500">Pecho</div>
                      <div className="text-slate-100">{p.chest_cm}</div>
                    </div>
                    <div className="bg-slate-900 rounded p-1.5">
                      <div className="text-slate-500">Cintura</div>
                      <div className="text-slate-100">{p.waist_cm}</div>
                    </div>
                    <div className="bg-slate-900 rounded p-1.5">
                      <div className="text-slate-500">Cadera</div>
                      <div className="text-slate-100">{p.hip_cm}</div>
                    </div>
                    <div className="bg-slate-900 rounded p-1.5">
                      <div className="text-slate-500">Manga</div>
                      <div className="text-slate-100">{p.sleeve_length_cm}</div>
                    </div>
                    <div className="bg-slate-900 rounded p-1.5">
                      <div className="text-slate-500">Entrep.</div>
                      <div className="text-slate-100">{p.inseam_cm}</div>
                    </div>
                  </div>

                  {p.notes && (
                    <p className="text-[11px] text-amber-300/90 pt-1">
                      Patronaje: {p.notes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
