import { API_BASE_URL, apiClient, openPdfFromEndpoint } from "./client";
import type {
  CreateExchangeRatePayload,
  CreatePaymentPayload,
  ExchangeRate,
  Payment,
  PaymentMethod,
} from "../types/erp";

export async function fetchExchangeRates(): Promise<ExchangeRate[]> {
  const { data } = await apiClient.get<ExchangeRate[]>("/exchange-rates/");
  return data;
}

export async function fetchLatestExchangeRate(
  currencyCode = "VES"
): Promise<ExchangeRate | null> {
  const rates = await fetchExchangeRates();
  const matching = rates.filter(
    (r) => r.currency_code.toUpperCase() === currencyCode.toUpperCase()
  );
  return matching[0] ?? null;
}

export async function createExchangeRate(
  payload: CreateExchangeRatePayload
): Promise<ExchangeRate> {
  const { data } = await apiClient.post<ExchangeRate>("/exchange-rates/", {
    currency_code: payload.currency_code ?? "VES",
    rate_to_usd: payload.rate_to_usd,
    source: payload.source,
  });
  return data;
}

export async function fetchPayments(params?: {
  order?: string;
  payment_method?: PaymentMethod;
  search?: string;
}): Promise<Payment[]> {
  const { data } = await apiClient.get<Payment[]>("/payments/", { params });
  return data;
}

export async function createPayment(
  payload: CreatePaymentPayload
): Promise<Payment> {
  const cleanPayload: Record<string, string> = {
    order: payload.order,
    amount_usd: payload.amount_usd,
    payment_method: payload.payment_method,
  };
  if (payload.reference_code?.trim()) {
    cleanPayload.reference_code = payload.reference_code.trim();
  }
  if (payload.exchange_rate_applied?.trim()) {
    cleanPayload.exchange_rate_applied = payload.exchange_rate_applied.trim();
  }
  const { data } = await apiClient.post<Payment>("/payments/", cleanPayload);
  return data;
}

export function getPaymentReceiptPdfUrl(paymentId: string): string {
  return `${API_BASE_URL}/payments/${paymentId}/receipt-pdf/`;
}

export async function downloadPaymentReceiptPdf(
  paymentId: string,
  receiptNumber: string
): Promise<void> {
  await openPdfFromEndpoint(
    `/payments/${paymentId}/receipt-pdf/`,
    `recibo-${receiptNumber}.pdf`
  );
}
