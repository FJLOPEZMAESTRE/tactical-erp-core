import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, TrendingUp } from "lucide-react";
import { extractApiErrorMessage } from "../../api/client";
import { createExchangeRate } from "../../api/finance";
import { InlineBanner } from "../../components/FeedbackStates";
import {
  erpKeys,
  type ExchangeRate,
  type ExchangeRateSource,
} from "../../types/erp";

export interface ExchangeRatesCardProps {
  rates: ExchangeRate[];
}

export const ExchangeRatesCard: React.FC<ExchangeRatesCardProps> = ({
  rates,
}) => {
  const queryClient = useQueryClient();
  const [rateValue, setRateValue] = useState("");
  const [source, setSource] = useState<ExchangeRateSource>("BCV");
  const [feedback, setFeedback] = useState<{
    variant: "error" | "success";
    message: string;
  } | null>(null);

  const latest = rates[0] ?? null;

  const createMutation = useMutation({
    mutationFn: createExchangeRate,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.exchangeRates });
      void queryClient.invalidateQueries({ queryKey: erpKeys.latestRate });
      setRateValue("");
      setFeedback({
        variant: "success",
        message: `Nueva tasa ${created.source} publicada: 1 USD = Bs. ${created.rate_to_usd} ${created.currency_code}. Los recibos emitidos previamente conservan su tasa congelada.`,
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
    const parsed = parseFloat(rateValue);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setFeedback({
        variant: "error",
        message: "Ingresa una tasa cambiaria válida mayor a 0.",
      });
      return;
    }
    createMutation.mutate({
      currency_code: "VES",
      rate_to_usd: parsed.toFixed(4),
      source,
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            Mesa Cambiaria (USD → VES)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Tasa aplicada automáticamente al congelar nuevos abonos
          </p>
        </div>
      </div>

      {latest && (
        <div className="bg-emerald-950/40 border border-emerald-800/80 rounded-xl p-3.5 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase font-semibold text-emerald-300">
              Tasa Vigente ({latest.source})
            </div>
            <div className="text-xl font-bold font-mono text-white mt-0.5">
              Bs. {latest.rate_to_usd}{" "}
              <span className="text-xs font-normal text-emerald-300">
                {latest.currency_code} / USD
              </span>
            </div>
          </div>
          <RefreshCw className="w-5 h-5 text-emerald-400/70" />
        </div>
      )}

      {feedback && (
        <InlineBanner
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div>
          <label className="block text-slate-300 mb-1">
            Nueva Tasa por 1.00 USD *
          </label>
          <input
            type="number"
            step="0.0001"
            min="0.0001"
            required
            value={rateValue}
            onChange={(e) => setRateValue(e.target.value)}
            placeholder="Ej: 53.1500"
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 font-mono text-white focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <label className="block text-slate-300 mb-1">Fuente</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as ExchangeRateSource)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
          >
            <option value="BCV">BCV (Banco Central de Venezuela)</option>
            <option value="Manual">Manual / Operativa</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold transition"
        >
          {createMutation.isPending
            ? "Publicando tasa..."
            : "Actualizar Tasa Vigente"}
        </button>
      </form>

      <div className="pt-3 border-t border-slate-800 space-y-2">
        <div className="text-xs font-semibold text-slate-400">
          Historial de Tasas ({rates.length})
        </div>
        <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
          {rates.map((rate, idx) => (
            <div
              key={rate.id}
              className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs flex items-center justify-between"
            >
              <div>
                <span className="font-mono font-semibold text-slate-100">
                  Bs. {rate.rate_to_usd}
                </span>
                <span className="text-slate-400 ml-2">({rate.source})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-slate-500">
                  {new Date(rate.effective_at).toLocaleDateString()}
                </span>
                {idx === 0 && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    ACTIVA
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
