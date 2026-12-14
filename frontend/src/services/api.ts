import type {
  Client,
  ExchangeRate,
  GarmentTemplate,
  MeasurementProfile,
  OrderStatus,
  Payment,
  PaymentMethod,
  ProductionOrder,
  RawMaterial,
} from "../types/erp";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000/api/v1";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Borrador",
  QUOTED: "Cotizada",
  IN_CUTTING: "En Corte",
  EMBROIDERY: "En Bordado",
  ASSEMBLY: "En Confección",
  QUALITY_CONTROL: "Control Calidad",
  DELIVERED: "Entregada",
  CANCELLED: "Cancelada",
};

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["QUOTED", "CANCELLED"],
  QUOTED: ["IN_CUTTING", "CANCELLED"],
  IN_CUTTING: ["EMBROIDERY", "CANCELLED"],
  EMBROIDERY: ["ASSEMBLY", "CANCELLED"],
  ASSEMBLY: ["QUALITY_CONTROL", "CANCELLED"],
  QUALITY_CONTROL: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ZELLE: "Zelle (USD)",
  CASH_USD: "Efectivo Divisas (USD)",
  WIRE_TRANSFER: "Transferencia Bancaria",
  MOBILE_PAYMENT: "Pago Móvil Interbancario",
};

function roundHalfUp(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const rounded = Math.floor(value * factor + 0.5 + 1e-12) / factor;
  return rounded.toFixed(decimals);
}

// ============================================================================
// Offline Transactional Mirror (Used automatically when Docker API is offline)
// Mirrors backend/scripts/seed_demo_data.py and exact domain invariants
// ============================================================================
interface MirrorStore {
  rates: ExchangeRate[];
  materials: RawMaterial[];
  garments: GarmentTemplate[];
  clients: Client[];
  orders: ProductionOrder[];
  payments: Payment[];
}

const mirrorStore: MirrorStore = {
  rates: [
    {
      id: "rate-bcv-current",
      currency_code: "VES",
      rate_to_usd: "52.4500",
      source: "BCV",
      effective_at: new Date().toISOString(),
    },
    {
      id: "rate-bcv-prev",
      currency_code: "VES",
      rate_to_usd: "51.8000",
      source: "BCV",
      effective_at: new Date(Date.now() - 86400000 * 5).toISOString(),
    },
  ],
  materials: [
    {
      id: "mat-1",
      sku: "TEL-RIPSTOP-NVY",
      name: "Tela Ripstop Antidesgarro 65/35 Azul Marino",
      unit: "M",
      unit_display: "Metros (m)",
      current_stock: "285.000",
      minimum_stock: "80.000",
      unit_cost_usd: "6.80",
      is_low_stock: false,
    },
    {
      id: "mat-2",
      sku: "TEL-GABARD-KHK",
      name: "Gabardina Industrial Ignífuga 8oz Khaki",
      unit: "M",
      unit_display: "Metros (m)",
      current_stock: "240.000",
      minimum_stock: "60.000",
      unit_cost_usd: "8.25",
      is_low_stock: false,
    },
    {
      id: "mat-3",
      sku: "HIL-POLY-BLK",
      name: "Hilo Poliéster Alta Tenacidad Tex-60 Negro",
      unit: "S",
      unit_display: "Conos (s)",
      current_stock: "69.500",
      minimum_stock: "20.000",
      unit_cost_usd: "3.40",
      is_low_stock: false,
    },
    {
      id: "mat-4",
      sku: "CIE-YKK-TAC20",
      name: "Cierre Metálico Reforzado YKK 20cm Latón",
      unit: "U",
      unit_display: "Unidades (u)",
      current_stock: "180.000",
      minimum_stock: "50.000",
      unit_cost_usd: "1.95",
      is_low_stock: false,
    },
    {
      id: "mat-5",
      sku: "VEL-TAC-ODG",
      name: "Velcro Grado Militar 5cm Verde Oliva",
      unit: "M",
      unit_display: "Metros (m)",
      current_stock: "11.500",
      minimum_stock: "30.000",
      unit_cost_usd: "2.10",
      is_low_stock: true,
    },
  ],
  garments: [
    {
      id: "gar-1",
      sku: "GAR-TAC-SHIRT",
      name: "Camisa Táctica Operativa Ripstop Manga Larga",
      description:
        "Camisa táctica con bolsillos ocultos portadocumentos, charreteras y porta-parches.",
      base_price_usd: "42.00",
      estimated_material_cost_usd: "14.06",
      bom_items: [
        {
          id: "bom-1",
          raw_material: "mat-1",
          raw_material_sku: "TEL-RIPSTOP-NVY",
          raw_material_name: "Tela Ripstop Antidesgarro 65/35 Azul Marino",
          raw_material_unit: "M",
          unit_cost_usd: "6.80",
          quantity_required: "1.850",
        },
        {
          id: "bom-2",
          raw_material: "mat-3",
          raw_material_sku: "HIL-POLY-BLK",
          raw_material_name: "Hilo Poliéster Alta Tenacidad Tex-60 Negro",
          raw_material_unit: "S",
          unit_cost_usd: "3.40",
          quantity_required: "0.250",
        },
        {
          id: "bom-3",
          raw_material: "mat-5",
          raw_material_sku: "VEL-TAC-ODG",
          raw_material_name: "Velcro Grado Militar 5cm Verde Oliva",
          raw_material_unit: "M",
          unit_cost_usd: "2.10",
          quantity_required: "0.300",
        },
      ],
    },
    {
      id: "gar-2",
      sku: "GAR-TAC-PANT",
      name: "Pantalón Cargo Táctico 8 Bolsillos Reforzado",
      description:
        "Pantalón táctico con refuerzo doble en rodillas y entrepierna, cierre YKK.",
      base_price_usd: "48.50",
      estimated_material_cost_usd: "14.19",
      bom_items: [
        {
          id: "bom-4",
          raw_material: "mat-1",
          raw_material_sku: "TEL-RIPSTOP-NVY",
          raw_material_name: "Tela Ripstop Antidesgarro 65/35 Azul Marino",
          raw_material_unit: "M",
          unit_cost_usd: "6.80",
          quantity_required: "1.650",
        },
        {
          id: "bom-5",
          raw_material: "mat-3",
          raw_material_sku: "HIL-POLY-BLK",
          raw_material_name: "Hilo Poliéster Alta Tenacidad Tex-60 Negro",
          raw_material_unit: "S",
          unit_cost_usd: "3.40",
          quantity_required: "0.300",
        },
        {
          id: "bom-6",
          raw_material: "mat-4",
          raw_material_sku: "CIE-YKK-TAC20",
          raw_material_name: "Cierre Metálico Reforzado YKK 20cm Latón",
          raw_material_unit: "U",
          unit_cost_usd: "1.95",
          quantity_required: "1.000",
        },
      ],
    },
    {
      id: "gar-3",
      sku: "GAR-IND-COVER",
      name: "Braga Industrial Petrolera con Cinta Reflectiva",
      description:
        "Overol enterizo industrial de gabardina pesada para planta y mantenimiento.",
      base_price_usd: "74.00",
      estimated_material_cost_usd: "32.00",
      bom_items: [
        {
          id: "bom-7",
          raw_material: "mat-2",
          raw_material_sku: "TEL-GABARD-KHK",
          raw_material_name: "Gabardina Industrial Ignífuga 8oz Khaki",
          raw_material_unit: "M",
          unit_cost_usd: "8.25",
          quantity_required: "3.200",
        },
        {
          id: "bom-8",
          raw_material: "mat-3",
          raw_material_sku: "HIL-POLY-BLK",
          raw_material_name: "Hilo Poliéster Alta Tenacidad Tex-60 Negro",
          raw_material_unit: "S",
          unit_cost_usd: "3.40",
          quantity_required: "0.500",
        },
        {
          id: "bom-9",
          raw_material: "mat-4",
          raw_material_sku: "CIE-YKK-TAC20",
          raw_material_name: "Cierre Metálico Reforzado YKK 20cm Latón",
          raw_material_unit: "U",
          unit_cost_usd: "1.95",
          quantity_required: "2.000",
        },
      ],
    },
  ],
  clients: [
    {
      id: "cli-1",
      name: "Seguridad Integral Escudo Norte C.A.",
      tax_id: "J-30984512-7",
      client_type: "CORPORATE",
      email: "compras@escudonorte-demo.com",
      phone: "+58 241-871-4410",
      address: "Av. Henry Ford, Centro Empresarial Sur, Nave B-4, Valencia",
      is_active: true,
      profiles_count: 2,
      created_at: new Date().toISOString(),
      measurement_profiles: [
        {
          id: "prof-1",
          client: "cli-1",
          client_name: "Seguridad Integral Escudo Norte C.A.",
          person_name: "Cap. Carlos Mendoza (Demo)",
          role_or_department: "Supervisor de Operaciones Tácticas",
          standard_size: "L",
          chest_cm: "106.5",
          waist_cm: "92.0",
          hip_cm: "103.0",
          sleeve_length_cm: "64.5",
          inseam_cm: "81.0",
          notes: "Hombro derecho +1.0 cm de holgura para funda de radio.",
          created_at: new Date().toISOString(),
        },
        {
          id: "prof-2",
          client: "cli-1",
          client_name: "Seguridad Integral Escudo Norte C.A.",
          person_name: "Ofic. Elena Rivas (Demo)",
          role_or_department: "Patrullaje Motorizado",
          standard_size: "M",
          chest_cm: "95.0",
          waist_cm: "78.5",
          hip_cm: "98.0",
          sleeve_length_cm: "60.0",
          inseam_cm: "77.5",
          notes: "Refuerzo adicional en rodilla interna.",
          created_at: new Date().toISOString(),
        },
      ],
    },
    {
      id: "cli-2",
      name: "Servicios Petroquímicos Orinoco S.A.",
      tax_id: "J-40511289-3",
      client_type: "CORPORATE",
      email: "logistica.hse@petroorinoco-demo.com",
      phone: "+58 281-265-8090",
      address: "Complejo Industrial Criogénico, Sector Puerto, Barcelona",
      is_active: true,
      profiles_count: 1,
      created_at: new Date().toISOString(),
      measurement_profiles: [
        {
          id: "prof-3",
          client: "cli-2",
          client_name: "Servicios Petroquímicos Orinoco S.A.",
          person_name: "Ing. Roberto Silva (Demo)",
          role_or_department: "Seguridad Industrial HSE",
          standard_size: "XL",
          chest_cm: "114.0",
          waist_cm: "101.0",
          hip_cm: "110.5",
          sleeve_length_cm: "66.0",
          inseam_cm: "83.0",
          notes: "Bordar grupo sanguíneo O+ en solapa izquierda.",
          created_at: new Date().toISOString(),
        },
      ],
    },
  ],
  orders: [
    {
      id: "ord-1",
      code: "ORD-2026-0001",
      client: "cli-1",
      client_name: "Seguridad Integral Escudo Norte C.A.",
      client_tax_id: "J-30984512-7",
      status: "ASSEMBLY",
      status_display: "En Confección",
      due_date: "2026-12-24",
      notes: "Dotación trimestral Escudo Norte — bordado institucional alta densidad.",
      stock_deducted: true,
      total_amount_usd: "905.00",
      total_paid_usd: "452.50",
      balance_due_usd: "452.50",
      payment_status: "PARTIAL",
      allowed_next_statuses: ["QUALITY_CONTROL", "CANCELLED"],
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      items: [
        {
          id: "item-1",
          garment_template: "gar-1",
          garment_sku: "GAR-TAC-SHIRT",
          garment_name: "Camisa Táctica Operativa Ripstop Manga Larga",
          measurement_profile: "prof-1",
          measurement_person_name: "Cap. Carlos Mendoza (Demo)",
          measurement_size: "L",
          quantity: 10,
          unit_price_usd: "42.00",
          line_total_usd: "420.00",
          customization_notes: "Parche Velcro frontal + apellido bordado en pecho derecho.",
        },
        {
          id: "item-2",
          garment_template: "gar-2",
          garment_sku: "GAR-TAC-PANT",
          garment_name: "Pantalón Cargo Táctico 8 Bolsillos Reforzado",
          measurement_profile: "prof-2",
          measurement_person_name: "Ofic. Elena Rivas (Demo)",
          measurement_size: "M",
          quantity: 10,
          unit_price_usd: "48.50",
          line_total_usd: "485.00",
          customization_notes: "Basta reforzada para bota táctica caña alta.",
        },
      ],
      status_logs: [
        {
          id: "log-1",
          from_status: "DRAFT",
          to_status: "QUOTED",
          changed_by_username: "admin",
          comment: "Cotización enviada y aprobada por gerencia de compras.",
          created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
        },
        {
          id: "log-2",
          from_status: "QUOTED",
          to_status: "IN_CUTTING",
          changed_by_username: "admin",
          comment: "Anticipo recibido; explosión BOM verificada y corte iniciado.",
          created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          id: "log-3",
          from_status: "IN_CUTTING",
          to_status: "EMBROIDERY",
          changed_by_username: "admin",
          comment: "Piezas delanteras enviadas a cabezales Tajima de 12 agujas.",
          created_at: new Date(Date.now() - 86400000).toISOString(),
        },
        {
          id: "log-4",
          from_status: "EMBROIDERY",
          to_status: "ASSEMBLY",
          changed_by_username: "admin",
          comment: "Bordados aprobados; ingreso a línea de costura plana y cerradora.",
          created_at: new Date().toISOString(),
        },
      ],
    },
    {
      id: "ord-2",
      code: "ORD-2026-0002",
      client: "cli-2",
      client_name: "Servicios Petroquímicos Orinoco S.A.",
      client_tax_id: "J-40511289-3",
      status: "QUOTED",
      status_display: "Cotizada",
      due_date: "2027-01-04",
      notes: "Lote HSE Planta Criogénica — cintas reflectivas 3M 2 pulgadas.",
      stock_deducted: false,
      total_amount_usd: "1110.00",
      total_paid_usd: "350.00",
      balance_due_usd: "760.00",
      payment_status: "PARTIAL",
      allowed_next_statuses: ["IN_CUTTING", "CANCELLED"],
      created_at: new Date(Date.now() - 86400000).toISOString(),
      items: [
        {
          id: "item-3",
          garment_template: "gar-3",
          garment_sku: "GAR-IND-COVER",
          garment_name: "Braga Industrial Petrolera con Cinta Reflectiva",
          measurement_profile: "prof-3",
          measurement_person_name: "Ing. Roberto Silva (Demo)",
          measurement_size: "XL",
          quantity: 15,
          unit_price_usd: "74.00",
          line_total_usd: "1110.00",
          customization_notes: "Logo corporativo espalda + cinta reflectiva gris plata.",
        },
      ],
      status_logs: [
        {
          id: "log-5",
          from_status: "DRAFT",
          to_status: "QUOTED",
          changed_by_username: "admin",
          comment: "Propuesta formal remitida a licitación HSE.",
          created_at: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
    },
    {
      id: "ord-3",
      code: "ORD-2026-0003",
      client: "cli-1",
      client_name: "Seguridad Integral Escudo Norte C.A.",
      client_tax_id: "J-30984512-7",
      status: "DRAFT",
      status_display: "Borrador",
      due_date: "2027-01-12",
      notes: "Reposición unidad motorizada — pendiente validación de tallas.",
      stock_deducted: false,
      total_amount_usd: "252.00",
      total_paid_usd: "0.00",
      balance_due_usd: "252.00",
      payment_status: "PENDING",
      allowed_next_statuses: ["QUOTED", "CANCELLED"],
      created_at: new Date().toISOString(),
      items: [
        {
          id: "item-4",
          garment_template: "gar-1",
          garment_sku: "GAR-TAC-SHIRT",
          garment_name: "Camisa Táctica Operativa Ripstop Manga Larga",
          measurement_profile: "prof-2",
          measurement_person_name: "Ofic. Elena Rivas (Demo)",
          measurement_size: "M",
          quantity: 6,
          unit_price_usd: "42.00",
          line_total_usd: "252.00",
          customization_notes: "Manga larga con refuerzo antidesgaste en codos.",
        },
      ],
      status_logs: [],
    },
  ],
  payments: [
    {
      id: "pay-1",
      receipt_number: "REC-2026-00001",
      order: "ord-1",
      order_code: "ORD-2026-0001",
      client_name: "Seguridad Integral Escudo Norte C.A.",
      amount_usd: "452.50",
      exchange_rate_applied: "52.4500",
      amount_local_currency: "23733.63",
      payment_method: "ZELLE",
      payment_method_display: "Zelle (USD)",
      reference_code: "ZLL-99482011",
      order_balance_due_usd: "452.50",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: "pay-2",
      receipt_number: "REC-2026-00002",
      order: "ord-2",
      order_code: "ORD-2026-0002",
      client_name: "Servicios Petroquímicos Orinoco S.A.",
      amount_usd: "350.00",
      exchange_rate_applied: "52.4500",
      amount_local_currency: "18357.50",
      payment_method: "WIRE_TRANSFER",
      payment_method_display: "Transferencia Bancaria",
      reference_code: "TRF-BCV-00781234",
      order_balance_due_usd: "760.00",
      created_at: new Date(Date.now() - 43200000).toISOString(),
    },
  ],
};

function recomputeOrderFinancials(order: ProductionOrder): void {
  const total = order.items.reduce(
    (acc, item) => acc + item.quantity * parseFloat(item.unit_price_usd),
    0
  );
  const paid = mirrorStore.payments
    .filter((p) => p.order === order.id)
    .reduce((acc, p) => acc + parseFloat(p.amount_usd), 0);
  const balance = Math.max(0, total - paid);
  order.total_amount_usd = roundHalfUp(total, 2);
  order.total_paid_usd = roundHalfUp(paid, 2);
  order.balance_due_usd = roundHalfUp(balance, 2);
  order.payment_status =
    total > 0 && balance <= 0.001 ? "PAID" : paid > 0 ? "PARTIAL" : "PENDING";
  order.allowed_next_statuses = ALLOWED_TRANSITIONS[order.status];
  order.status_display = STATUS_LABELS[order.status];
}

let backendOnlineCache: boolean | null = null;

async function probeBackend(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${API_BASE_URL}/exchange-rates/`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    backendOnlineCache = res.ok;
    return res.ok;
  } catch {
    backendOnlineCache = false;
    return false;
  }
}

export interface DashboardSnapshot {
  isLiveBackend: boolean;
  rates: ExchangeRate[];
  materials: RawMaterial[];
  garments: GarmentTemplate[];
  clients: Client[];
  orders: ProductionOrder[];
  payments: Payment[];
}

export async function fetchErpSnapshot(): Promise<DashboardSnapshot> {
  const online = await probeBackend();
  if (online) {
    const [rates, materials, garments, clients, orders, payments] =
      await Promise.all([
        fetch(`${API_BASE_URL}/exchange-rates/`).then((r) => r.json()),
        fetch(`${API_BASE_URL}/materials/`).then((r) => r.json()),
        fetch(`${API_BASE_URL}/garments/`).then((r) => r.json()),
        fetch(`${API_BASE_URL}/clients/`).then((r) => r.json()),
        fetch(`${API_BASE_URL}/orders/`).then((r) => r.json()),
        fetch(`${API_BASE_URL}/payments/`).then((r) => r.json()),
      ]);
    return {
      isLiveBackend: true,
      rates,
      materials,
      garments,
      clients,
      orders,
      payments,
    };
  }

  mirrorStore.orders.forEach(recomputeOrderFinancials);
  return {
    isLiveBackend: false,
    rates: structuredClone(mirrorStore.rates),
    materials: structuredClone(mirrorStore.materials),
    garments: structuredClone(mirrorStore.garments),
    clients: structuredClone(mirrorStore.clients),
    orders: structuredClone(mirrorStore.orders),
    payments: structuredClone(mirrorStore.payments),
  };
}

export async function transitionOrder(
  orderId: string,
  toStatus: OrderStatus,
  comment: string
): Promise<ProductionOrder> {
  if (backendOnlineCache) {
    const res = await fetch(`${API_BASE_URL}/orders/${orderId}/transition/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ to_status: toStatus, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail ?? "Error en transición de estado.");
    }
    return data;
  }

  const order = mirrorStore.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Orden no encontrada.");

  const allowed = ALLOWED_TRANSITIONS[order.status];
  if (!allowed.includes(toStatus)) {
    throw new Error(
      `Transición inválida de ${order.status} a ${toStatus}. Permitidas: ${
        allowed.join(", ") || "ninguna"
      }.`
    );
  }

  if (toStatus === "IN_CUTTING" && !order.stock_deducted) {
    if (order.items.length === 0) {
      throw new Error("No se puede pasar a IN_CUTTING una orden sin ítems.");
    }
    const reqByMat = new Map<string, number>();
    for (const item of order.items) {
      const garment = mirrorStore.garments.find(
        (g) => g.id === item.garment_template
      );
      if (!garment) continue;
      for (const bom of garment.bom_items) {
        const prev = reqByMat.get(bom.raw_material) ?? 0;
        reqByMat.set(
          bom.raw_material,
          prev + item.quantity * parseFloat(bom.quantity_required)
        );
      }
    }

    const shortages: string[] = [];
    for (const [matId, needed] of reqByMat.entries()) {
      const mat = mirrorStore.materials.find((m) => m.id === matId);
      if (!mat) continue;
      const avail = parseFloat(mat.current_stock);
      if (avail < needed) {
        shortages.push(
          `${mat.sku}: requerido ${needed.toFixed(3)} ${mat.unit}, disponible ${avail.toFixed(3)} ${mat.unit}`
        );
      }
    }
    if (shortages.length > 0) {
      throw new Error(
        `Stock insuficiente para iniciar corte (transacción revertida): ${shortages.join("; ")}`
      );
    }

    for (const [matId, needed] of reqByMat.entries()) {
      const mat = mirrorStore.materials.find((m) => m.id === matId)!;
      const updated = parseFloat(mat.current_stock) - needed;
      mat.current_stock = roundHalfUp(updated, 3);
      mat.is_low_stock = updated <= parseFloat(mat.minimum_stock);
    }
    order.stock_deducted = true;
  }

  const prevStatus = order.status;
  order.status = toStatus;
  order.status_logs.push({
    id: `log-${Date.now()}`,
    from_status: prevStatus,
    to_status: toStatus,
    changed_by_username: "operador_planta",
    comment: comment || `Transición a ${STATUS_LABELS[toStatus]}`,
    created_at: new Date().toISOString(),
  });
  recomputeOrderFinancials(order);
  return structuredClone(order);
}

export async function registerPayment(payload: {
  order: string;
  amount_usd: string;
  exchange_rate_applied?: string;
  payment_method: PaymentMethod;
  reference_code: string;
}): Promise<Payment> {
  if (backendOnlineCache) {
    const body: Record<string, string> = {
      order: payload.order,
      amount_usd: payload.amount_usd,
      payment_method: payload.payment_method,
      reference_code: payload.reference_code,
    };
    if (payload.exchange_rate_applied?.trim()) {
      body.exchange_rate_applied = payload.exchange_rate_applied.trim();
    }
    const res = await fetch(`${API_BASE_URL}/payments/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail ?? "Error al registrar el pago.");
    }
    return data;
  }

  const order = mirrorStore.orders.find((o) => o.id === payload.order);
  if (!order) throw new Error("Orden no encontrada.");
  if (order.status === "CANCELLED") {
    throw new Error("No se pueden registrar abonos sobre una orden cancelada.");
  }

  recomputeOrderFinancials(order);
  const amount = parseFloat(payload.amount_usd);
  if (Number.isNaN(amount) || amount <= 0) {
    throw new Error("El monto del abono debe ser mayor a $0.00 USD.");
  }
  const balance = parseFloat(order.balance_due_usd);
  if (amount > balance + 1e-6) {
    throw new Error(
      `El abono de $${roundHalfUp(amount, 2)} USD excede el saldo pendiente de ${order.code} ($${order.balance_due_usd} USD).`
    );
  }

  const rateVal = payload.exchange_rate_applied?.trim()
    ? parseFloat(payload.exchange_rate_applied)
    : parseFloat(mirrorStore.rates[0].rate_to_usd);

  const frozenRate = roundHalfUp(rateVal, 4);
  const localAmount = roundHalfUp(amount * parseFloat(frozenRate), 2);
  const seq = mirrorStore.payments.length + 1;
  const newPayment: Payment = {
    id: `pay-${Date.now()}`,
    receipt_number: `REC-2026-${String(seq).padStart(5, "0")}`,
    order: order.id,
    order_code: order.code,
    client_name: order.client_name,
    amount_usd: roundHalfUp(amount, 2),
    exchange_rate_applied: frozenRate,
    amount_local_currency: localAmount,
    payment_method: payload.payment_method,
    payment_method_display: PAYMENT_METHOD_LABELS[payload.payment_method],
    reference_code: payload.reference_code,
    order_balance_due_usd: roundHalfUp(Math.max(0, balance - amount), 2),
    created_at: new Date().toISOString(),
  };
  mirrorStore.payments.unshift(newPayment);
  recomputeOrderFinancials(order);
  return structuredClone(newPayment);
}

export async function createExchangeRate(payload: {
  rate_to_usd: string;
  source: "BCV" | "Manual";
}): Promise<ExchangeRate> {
  if (backendOnlineCache) {
    const res = await fetch(`${API_BASE_URL}/exchange-rates/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currency_code: "VES",
        rate_to_usd: payload.rate_to_usd,
        source: payload.source,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail ?? "Error registrando tasa.");
    return data;
  }

  const parsed = parseFloat(payload.rate_to_usd);
  if (Number.isNaN(parsed) || parsed <= 0) {
    throw new Error("La tasa debe ser un número positivo.");
  }
  const entry: ExchangeRate = {
    id: `rate-${Date.now()}`,
    currency_code: "VES",
    rate_to_usd: roundHalfUp(parsed, 4),
    source: payload.source,
    effective_at: new Date().toISOString(),
  };
  mirrorStore.rates.unshift(entry);
  return structuredClone(entry);
}

export async function createProductionOrder(payload: {
  client: string;
  due_date: string;
  notes: string;
  garment_template: string;
  measurement_profile: string | null;
  quantity: number;
  customization_notes: string;
}): Promise<ProductionOrder> {
  if (backendOnlineCache) {
    const res = await fetch(`${API_BASE_URL}/orders/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client: payload.client,
        due_date: payload.due_date || null,
        notes: payload.notes,
        items: [
          {
            garment_template: payload.garment_template,
            measurement_profile: payload.measurement_profile || null,
            quantity: payload.quantity,
            customization_notes: payload.customization_notes,
          },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail ?? "Error creando orden.");
    return data;
  }

  const client = mirrorStore.clients.find((c) => c.id === payload.client);
  const garment = mirrorStore.garments.find(
    (g) => g.id === payload.garment_template
  );
  if (!client || !garment) throw new Error("Cliente o prenda inválidos.");

  const profile: MeasurementProfile | undefined = client.measurement_profiles.find(
    (p) => p.id === payload.measurement_profile
  );

  const seq = mirrorStore.orders.length + 1;
  const lineTotal = roundHalfUp(
    payload.quantity * parseFloat(garment.base_price_usd),
    2
  );
  const order: ProductionOrder = {
    id: `ord-${Date.now()}`,
    code: `ORD-2026-${String(seq).padStart(4, "0")}`,
    client: client.id,
    client_name: client.name,
    client_tax_id: client.tax_id,
    status: "DRAFT",
    status_display: "Borrador",
    due_date: payload.due_date || null,
    notes: payload.notes,
    stock_deducted: false,
    total_amount_usd: lineTotal,
    total_paid_usd: "0.00",
    balance_due_usd: lineTotal,
    payment_status: "PENDING",
    allowed_next_statuses: ["QUOTED", "CANCELLED"],
    created_at: new Date().toISOString(),
    items: [
      {
        id: `item-${Date.now()}`,
        garment_template: garment.id,
        garment_sku: garment.sku,
        garment_name: garment.name,
        measurement_profile: profile?.id ?? null,
        measurement_person_name: profile?.person_name ?? null,
        measurement_size: profile?.standard_size ?? null,
        quantity: payload.quantity,
        unit_price_usd: garment.base_price_usd,
        line_total_usd: lineTotal,
        customization_notes: payload.customization_notes,
      },
    ],
    status_logs: [],
  };
  mirrorStore.orders.unshift(order);
  return structuredClone(order);
}

export function getQuotePdfUrl(orderId: string): string {
  return `${API_BASE_URL}/orders/${orderId}/quote-pdf/`;
}

export function getReceiptPdfUrl(paymentId: string): string {
  return `${API_BASE_URL}/payments/${paymentId}/receipt-pdf/`;
}
