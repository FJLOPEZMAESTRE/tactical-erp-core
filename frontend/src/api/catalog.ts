import { apiClient } from "./client";
import type {
  CreateGarmentPayload,
  CreateRawMaterialPayload,
  GarmentTemplate,
  RawMaterial,
} from "../types/erp";

export async function fetchMaterials(params?: {
  low_stock?: boolean;
  search?: string;
}): Promise<RawMaterial[]> {
  const { data } = await apiClient.get<RawMaterial[]>("/materials/", {
    params,
  });
  return data;
}

export async function fetchMaterialAlerts(): Promise<RawMaterial[]> {
  const { data } = await apiClient.get<RawMaterial[]>("/materials/alerts/");
  return data;
}

export async function createMaterial(
  payload: CreateRawMaterialPayload
): Promise<RawMaterial> {
  const { data } = await apiClient.post<RawMaterial>("/materials/", payload);
  return data;
}

export async function patchMaterialStock(
  id: string,
  current_stock: string
): Promise<RawMaterial> {
  const { data } = await apiClient.patch<RawMaterial>(`/materials/${id}/`, {
    current_stock,
  });
  return data;
}

export async function fetchGarments(params?: {
  search?: string;
}): Promise<GarmentTemplate[]> {
  const { data } = await apiClient.get<GarmentTemplate[]>("/garments/", {
    params,
  });
  return data;
}

export async function createGarment(
  payload: CreateGarmentPayload
): Promise<GarmentTemplate> {
  const { data } = await apiClient.post<GarmentTemplate>("/garments/", payload);
  return data;
}
