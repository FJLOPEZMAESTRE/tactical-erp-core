import { API_BASE_URL, apiClient, openPdfFromEndpoint } from "./client";
import type {
  CreateProductionOrderPayload,
  OrderStatus,
  OrderTransitionPayload,
  ProductionOrder,
} from "../types/erp";

export async function fetchOrders(params?: {
  status?: OrderStatus;
  client?: string;
  search?: string;
}): Promise<ProductionOrder[]> {
  const { data } = await apiClient.get<ProductionOrder[]>("/orders/", {
    params,
  });
  return data;
}

export async function fetchOrderById(id: string): Promise<ProductionOrder> {
  const { data } = await apiClient.get<ProductionOrder>(`/orders/${id}/`);
  return data;
}

export async function createOrder(
  payload: CreateProductionOrderPayload
): Promise<ProductionOrder> {
  const { data } = await apiClient.post<ProductionOrder>("/orders/", payload);
  return data;
}

export async function transitionOrder(
  id: string,
  payload: OrderTransitionPayload
): Promise<ProductionOrder> {
  const { data } = await apiClient.post<ProductionOrder>(
    `/orders/${id}/transition/`,
    payload
  );
  return data;
}

export function getOrderQuotePdfUrl(orderId: string): string {
  return `${API_BASE_URL}/orders/${orderId}/quote-pdf/`;
}

export async function downloadOrderQuotePdf(
  orderId: string,
  orderCode: string
): Promise<void> {
  await openPdfFromEndpoint(
    `/orders/${orderId}/quote-pdf/`,
    `cotizacion-${orderCode}.pdf`
  );
}
