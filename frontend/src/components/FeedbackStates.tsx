import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Inbox,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

export interface LoadingStateProps {
  label?: string;
  rows?: number;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = "Cargando datos operativos...",
  rows = 3,
}) => (
  <div
    role="status"
    aria-live="polite"
    className="bg-slate-900/70 border border-slate-800 rounded-xl p-5 space-y-4"
  >
    <div className="flex items-center gap-2.5 text-xs text-slate-400 font-mono">
      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
      <span>{label}</span>
    </div>
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-10 rounded-lg bg-slate-800/70 animate-pulse"
        />
      ))}
    </div>
  </div>
);

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Error al consultar el backend",
  message,
  onRetry,
}) => (
  <div
    role="alert"
    className="bg-rose-950/40 border border-rose-800/80 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
      <div>
        <h3 className="text-sm font-semibold text-rose-200">{title}</h3>
        <p className="text-xs text-rose-300/90 mt-1 leading-relaxed">
          {message}
        </p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="px-3.5 py-2 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reintentar
      </button>
    )}
  </div>
);

export interface InlineBannerProps {
  variant: "error" | "success";
  message: string;
  onDismiss?: () => void;
}

export const InlineBanner: React.FC<InlineBannerProps> = ({
  variant,
  message,
  onDismiss,
}) => {
  const isError = variant === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-start justify-between gap-3 ${
        isError
          ? "bg-rose-950/75 border-rose-700 text-rose-100"
          : "bg-emerald-950/75 border-emerald-700 text-emerald-100"
      }`}
    >
      <div className="flex items-start gap-2.5">
        {isError ? (
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <span className="leading-relaxed">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className="text-slate-300 hover:text-white p-0.5"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-xl p-8 text-center flex flex-col items-center">
    <div className="w-11 h-11 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
    <p className="text-xs text-slate-400 mt-1 max-w-md">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
