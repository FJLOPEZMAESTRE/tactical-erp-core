/**
 * Strict domain types & enums aligned 1:1 with Django REST Framework serializers (/api/v1/).
 * All monetary amounts, anthropometric dimensions, and exchange rates travel as strings
 * (`COERCE_DECIMAL_TO_STRING = True`) to prevent IEEE-754 floating-point drift.
 */

export type ClientType = "CORPORATE" | "INDIVIDUAL";

export type StandardSize =
  | "XS"
  | "S"
  | "M"
  | "L"
  | "XL"
  | "XXL"
  | "3XL"
  | "CUSTOM";

export type MeasureUnit = "M" | "U" | "S";

export type OrderStatus =
  | "DRAFT"
  | "QUOTED"
  | "IN_CUTTING"
  | "EMBROIDERY"
  | "ASSEMBLY"
  | "QUALITY_CONTROL"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus = "PENDING" | "PARTIAL" | "PAID";

export type PaymentMethod =
  | "ZELLE"
  | "CASH_USD"
  | "WIRE_TRANSFER"
  | "MOBILE_PAYMENT";

export type ExchangeRateSource = "BCV" | "Manual";

export const ORDER_STATUS_SEQUENCE: readonly OrderStatus[] = [
  "DRAFT",
  "QUOTED",
  "IN_CUTTING",
  "EMBROIDERY",
  "ASSEMBLY",
  "QUALITY_CONTROL",
  "DELIVERED",
  "CANCELLED",
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Borrador",
  QUOTED: "Cotizada",
  IN_CUTTING: "En Corte",
  EMBROIDERY: "En Bordado",
  ASSEMBLY: "En Confección",
  QUALITY_CONTROL: "Control de Calidad",
  DELIVERED: "Entregada",
  CANCELLED: "Cancelada",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pendiente",
  PARTIAL: "Abono Parcial",
  PAID: "Pagada",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ZELLE: "Zelle (USD)",
  CASH_USD: "Efectivo Divisas (USD)",
  WIRE_TRANSFER: "Transferencia Bancaria",
  MOBILE_PAYMENT: "Pago Móvil Interbancario",
};

export const CLIENT_TYPE_LABELS: Record<ClientType, string> = {
  CORPORATE: "Corporativo / Institucional",
  INDIVIDUAL: "Individual / Particular",
};

export const MEASURE_UNIT_LABELS: Record<MeasureUnit, string> = {
  M: "Metros (m)",
  U: "Unidades (u)",
  S: "Conos (s)",
};

export const STANDARD_SIZES: readonly StandardSize[] = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "3XL",
  "CUSTOM",
] as const;

// ----------------------------------------------------------------------------
// Clients & Anthropometric Measurements (/api/v1/clients/, /api/v1/measurements/)
// ----------------------------------------------------------------------------
export interface MeasurementProfile {
  id: string;
  client: string;
  client_name: string;
  person_name: string;
  role_or_department: string;
  standard_size: StandardSize;
  chest_cm: string;
  waist_cm: string;
  hip_cm: string;
  sleeve_length_cm: string;
  inseam_cm: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CreateMeasurementPayload {
  client: string;
  person_name: string;
  role_or_department?: string;
  standard_size: StandardSize;
  chest_cm: string;
  waist_cm: string;
  hip_cm: string;
  sleeve_length_cm: string;
  inseam_cm: string;
  notes?: string;
}

export interface Client {
  id: string;
  name: string;
  tax_id: string;
  client_type: ClientType;
  email: string;
  phone: string;
  address: string;
  is_active: boolean;
  profiles_count: number;
  measurement_profiles: MeasurementProfile[];
  created_at: string;
  updated_at: string;
}

export interface CreateClientPayload {
  name: string;
  tax_id: string;
  client_type: ClientType;
  email?: string;
  phone?: string;
  address?: string;
  is_active?: boolean;
}

// ----------------------------------------------------------------------------
// Catalog: Raw Materials & Garment Templates + BOM (/api/v1/materials/, /api/v1/garments/)
// ----------------------------------------------------------------------------
export interface RawMaterial {
  id: string;
  sku: string;
  name: string;
  unit: MeasureUnit;
  unit_display: string;
  current_stock: string;
  minimum_stock: string;
  unit_cost_usd: string;
  is_low_stock: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateRawMaterialPayload {
  sku: string;
  name: string;
  unit: MeasureUnit;
  current_stock: string;
  minimum_stock: string;
  unit_cost_usd: string;
}

export interface BOMItem {
  id: string;
  raw_material: string;
  raw_material_sku: string;
  raw_material_name: string;
  raw_material_unit: MeasureUnit;
  unit_cost_usd: string;
  quantity_required: string;
}

export interface CreateBOMItemPayload {
  raw_material: string;
  quantity_required: string;
}

export interface GarmentTemplate {
  id: string;
  sku: string;
  name: string;
  description: string;
  base_price_usd: string;
  estimated_material_cost_usd: string;
  bom_items: BOMItem[];
  created_at: string;
  updated_at: string;
}

export interface CreateGarmentPayload {
  sku: string;
  name: string;
  description?: string;
  base_price_usd: string;
  bom_items: CreateBOMItemPayload[];
}

// ----------------------------------------------------------------------------
// Production Orders & State Machine (/api/v1/orders/)
// ----------------------------------------------------------------------------
export interface ProductionOrderItem {
  id: string;
  garment_template: string;
  garment_sku: string;
  garment_name: string;
  measurement_profile: string | null;
  measurement_person_name: string | null;
  measurement_size: StandardSize | null;
  quantity: number;
  unit_price_usd: string;
  line_total_usd: string;
  customization_notes: string;
}

export interface CreateProductionOrderItemPayload {
  garment_template: string;
  measurement_profile?: string | null;
  quantity: number;
  unit_price_usd?: string;
  customization_notes?: string;
}

export interface OrderStatusLog {
  id: string;
  from_status: OrderStatus;
  to_status: OrderStatus;
  changed_by: number | null;
  changed_by_username: string;
  comment: string;
  created_at: string;
}

export interface ProductionOrder {
  id: string;
  code: string;
  client: string;
  client_name: string;
  client_tax_id: string;
  status: OrderStatus;
  status_display: string;
  due_date: string | null;
  notes: string;
  stock_deducted: boolean;
  total_amount_usd: string;
  total_paid_usd: string;
  balance_due_usd: string;
  payment_status: PaymentStatus;
  allowed_next_statuses: OrderStatus[];
  items: ProductionOrderItem[];
  status_logs: OrderStatusLog[];
  created_at: string;
  updated_at: string;
}

export interface CreateProductionOrderPayload {
  client: string;
  due_date?: string | null;
  notes?: string;
  items: CreateProductionOrderItemPayload[];
}

export interface OrderTransitionPayload {
  to_status: OrderStatus;
  comment?: string;
}

// ----------------------------------------------------------------------------
// Finance: Multi-currency Exchange Rates & Payments (/api/v1/exchange-rates/, /api/v1/payments/)
// ----------------------------------------------------------------------------
export interface ExchangeRate {
  id: string;
  currency_code: string;
  rate_to_usd: string;
  source: ExchangeRateSource;
  effective_at: string;
  created_at: string;
  updated_at: string;
}

export interface CreateExchangeRatePayload {
  currency_code?: string;
  rate_to_usd: string;
  source: ExchangeRateSource;
}

export interface Payment {
  id: string;
  receipt_number: string;
  order: string;
  order_code: string;
  client_name: string;
  amount_usd: string;
  exchange_rate_applied: string;
  amount_local_currency: string;
  payment_method: PaymentMethod;
  payment_method_display: string;
  reference_code: string;
  order_balance_due_usd: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePaymentPayload {
  order: string;
  amount_usd: string;
  exchange_rate_applied?: string | null;
  payment_method: PaymentMethod;
  reference_code?: string;
}

// ----------------------------------------------------------------------------
// TanStack Query Cache Key Registry
// ----------------------------------------------------------------------------
export const erpKeys = {
  clients: (filters?: Record<string, unknown>) =>
    filters ? (["clients", filters] as const) : (["clients"] as const),
  measurements: (clientId?: string) =>
    clientId
      ? (["measurements", { clientId }] as const)
      : (["measurements"] as const),
  materials: (lowStock?: boolean) =>
    lowStock !== undefined
      ? (["materials", { lowStock }] as const)
      : (["materials"] as const),
  materialAlerts: ["materials", "alerts"] as const,
  garments: ["garments"] as const,
  orders: (statusFilter?: string) =>
    statusFilter && statusFilter !== "ALL"
      ? (["orders", { status: statusFilter }] as const)
      : (["orders"] as const),
  exchangeRates: ["exchange-rates"] as const,
  latestRate: ["exchange-rates", "latest"] as const,
  payments: (orderId?: string) =>
    orderId ? (["payments", { orderId }] as const) : (["payments"] as const),
};

// ----------------------------------------------------------------------------
// Currency Formatting Helpers
// ----------------------------------------------------------------------------
export function formatUsd(value: string | number): string {
  const num = typeof value === "number" ? value : parseFloat(value || "0");
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isNaN(num) ? 0 : num);
}

export function formatVes(
  usdValue: string | number,
  rateToUsd?: string | number | null
): string {
  const usd =
    typeof usdValue === "number" ? usdValue : parseFloat(usdValue || "0");
  const rate =
    rateToUsd === undefined || rateToUsd === null
      ? 0
      : typeof rateToUsd === "number"
      ? rateToUsd
      : parseFloat(rateToUsd || "0");
  if (!rate || Number.isNaN(usd) || Number.isNaN(rate)) {
    return "—";
  }
  const ves = Math.floor(usd * rate * 100 + 0.5 + 1e-9) / 100;
  return new Intl.NumberFormat("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(ves);
}
