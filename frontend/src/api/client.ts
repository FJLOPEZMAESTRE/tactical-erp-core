import axios, { AxiosError } from "axios";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export class ApiClientError extends Error {
  public readonly status?: number;
  public readonly details?: unknown;

  constructor(message: string, status?: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

/**
 * Extracts a human-readable Spanish error message from DRF / custom_exception_handler payloads.
 */
export function extractApiErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }

  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<Record<string, unknown> | string[]>;
    if (!axiosErr.response) {
      return `No se pudo conectar con el servidor backend (${API_BASE_URL}). Verifica que los contenedores Docker estén activos.`;
    }

    const data = axiosErr.response.data;
    if (Array.isArray(data) && data.length > 0) {
      return String(data[0]);
    }

    if (data && typeof data === "object" && !Array.isArray(data)) {
      if ("errors" in data && data.errors) {
        if (Array.isArray(data.errors) && data.errors.length > 0) {
          return data.errors.map(String).join(" ");
        }
        if (typeof data.errors === "object" && data.errors !== null) {
          const entries = Object.entries(
            data.errors as Record<string, unknown>
          );
          if (entries.length > 0) {
            return entries
              .map(([field, msgs]) =>
                Array.isArray(msgs)
                  ? `${field}: ${msgs.join(", ")}`
                  : `${field}: ${String(msgs)}`
              )
              .join(" | ");
          }
        }
      }

      if (typeof data.detail === "string" && data.detail.trim()) {
        return data.detail;
      }

      const fieldMessages = Object.entries(data)
        .filter(([key]) => key !== "detail")
        .map(([field, val]) => {
          if (Array.isArray(val)) return `${field}: ${val.join(", ")}`;
          if (typeof val === "string") return `${field}: ${val}`;
          return `${field}: valor inválido`;
        });
      if (fieldMessages.length > 0) {
        return fieldMessages.join(" | ");
      }
    }

    return `Error HTTP ${axiosErr.response.status} al procesar la solicitud.`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Ocurrió un error inesperado al comunicarse con el ERP.";
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const message = extractApiErrorMessage(error);
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    const details = axios.isAxiosError(error)
      ? error.response?.data
      : undefined;
    return Promise.reject(new ApiClientError(message, status, details));
  }
);

/**
 * Triggers a browser file open/download from a binary PDF endpoint using Axios blob transfer
 * so backend validation or 404 errors can be caught cleanly in the UI.
 */
export async function openPdfFromEndpoint(
  relativePath: string,
  fallbackFilename: string
): Promise<void> {
  const response = await apiClient.get<Blob>(relativePath, {
    responseType: "blob",
  });
  const pdfBlob = new Blob([response.data], { type: "application/pdf" });
  const blobUrl = window.URL.createObjectURL(pdfBlob);

  const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = fallbackFilename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60_000);
}
