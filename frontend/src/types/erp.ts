export type ClientType = "CORPORATE" | "INDIVIDUAL";

export type StandardSize = "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL" | "CUSTOM";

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
}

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

export interface GarmentTemplate {
  id: string;
  sku: string;
  name: string;
  description: string;
  base_price_usd: string;
  estimated_material_cost_usd: string;
  bom_items: BOMItem[];
}

export interface ProductionOrderItem {
  id: string;
  garment_template: string;
  garment_sku: string;
  garment_name: string;
  measurement_profile: string | null;
  measurement_person_name: string | null;
  measurement_size: string | null;
  quantity: number;
  unit_price_usd: string;
  line_total_usd: string;
  customization_notes: string;
}

export interface OrderStatusLog {
  id: string;
  from_status: OrderStatus;
  to_status: OrderStatus;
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
}

export interface ExchangeRate {
  id: string;
  currency_code: string;
  rate_to_usd: string;
  source: "BCV" | "Manual";
  effective_at: string;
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
}
