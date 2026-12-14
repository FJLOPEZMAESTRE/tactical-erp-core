import { apiClient } from "./client";
import type {
  Client,
  ClientType,
  CreateClientPayload,
  CreateMeasurementPayload,
  MeasurementProfile,
  StandardSize,
} from "../types/erp";

export async function fetchClients(params?: {
  client_type?: ClientType;
  is_active?: boolean;
  search?: string;
}): Promise<Client[]> {
  const { data } = await apiClient.get<Client[]>("/clients/", { params });
  return data;
}

export async function createClient(
  payload: CreateClientPayload
): Promise<Client> {
  const { data } = await apiClient.post<Client>("/clients/", payload);
  return data;
}

export async function fetchMeasurements(params?: {
  client?: string;
  standard_size?: StandardSize;
  search?: string;
}): Promise<MeasurementProfile[]> {
  const { data } = await apiClient.get<MeasurementProfile[]>("/measurements/", {
    params,
  });
  return data;
}

export async function createMeasurement(
  payload: CreateMeasurementPayload
): Promise<MeasurementProfile> {
  const { data } = await apiClient.post<MeasurementProfile>(
    "/measurements/",
    payload
  );
  return data;
}

export async function deleteMeasurement(id: string): Promise<void> {
  await apiClient.delete(`/measurements/${id}/`);
}
