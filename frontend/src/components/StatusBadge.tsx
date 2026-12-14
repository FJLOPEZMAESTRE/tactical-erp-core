import React from "react";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderStatus,
  type PaymentStatus,
} from "../types/erp";

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  DRAFT: "bg-slate-800/90 text-slate-300 border-slate-700",
  QUOTED: "bg-sky-950/80 text-sky-300 border-sky-800",
  IN_CUTTING: "bg-amber-950/80 text-amber-300 border-amber-700",
  EMBROIDERY: "bg-purple-950/80 text-purple-300 border-purple-800",
  ASSEMBLY: "bg-indigo-950/80 text-indigo-300 border-indigo-800",
  QUALITY_CONTROL: "bg-teal-950/80 text-teal-300 border-teal-700",
  DELIVERED: "bg-emerald-950/80 text-emerald-300 border-emerald-700",
  CANCELLED: "bg-rose-950/80 text-rose-300 border-rose-800",
};

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  PENDING: "bg-slate-800 text-slate-300 border-slate-700",
  PARTIAL: "bg-amber-950/80 text-amber-300 border-amber-700",
  PAID: "bg-emerald-950/80 text-emerald-300 border-emerald-700",
};

export interface OrderStatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({
  status,
  className = "",
}) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ORDER_STATUS_STYLES[status]} ${className}`}
  >
    {ORDER_STATUS_LABELS[status]}
  </span>
);

export interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  className?: string;
}

export const PaymentStatusBadge: React.FC<PaymentStatusBadgeProps> = ({
  status,
  className = "",
}) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-medium border ${PAYMENT_STATUS_STYLES[status]} ${className}`}
  >
    {PAYMENT_STATUS_LABELS[status]}
  </span>
);

export interface StockStatusBadgeProps {
  isLowStock: boolean;
}

export const StockStatusBadge: React.FC<StockStatusBadgeProps> = ({
  isLowStock,
}) =>
  isLowStock ? (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-950 text-rose-300 border border-rose-700">
      STOCK CRÍTICO
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-950/70 text-emerald-300 border border-emerald-800">
      Óptimo
    </span>
  );
