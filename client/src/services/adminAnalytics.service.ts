import { apiClient } from "../api/client";
import { API_ENDPOINTS } from "../api/endpoints";
import type { ApiResponse } from "../api/types";

export type AnalyticsPreset = "today" | "7d" | "30d" | "month";

export interface DateRangeParams {
  preset?: AnalyticsPreset;
  startDate?: string;
  endDate?: string;
  wardId?: string;
}

function withParams(params: DateRangeParams) {
  const search = new URLSearchParams();
  if (params.preset) search.set("preset", params.preset);
  if (params.startDate) search.set("startDate", params.startDate);
  if (params.endDate) search.set("endDate", params.endDate);
  if (params.wardId) search.set("wardId", params.wardId);
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function get<T>(url: string): Promise<T> {
  const response = await apiClient.get<ApiResponse<T>>(url);
  if (!response.data.data) throw new Error(response.data.message || "No analytics data returned");
  return response.data.data;
}

export const adminAnalyticsService = {
  overview: (params: DateRangeParams) =>
    get<any>(`${API_ENDPOINTS.ADMIN_ANALYTICS.OVERVIEW}${withParams(params)}`),
  water: (params: DateRangeParams) =>
    get<any>(`${API_ENDPOINTS.ADMIN_ANALYTICS.WATER}${withParams(params)}`),
  complaints: (params: DateRangeParams) =>
    get<any>(`${API_ENDPOINTS.ADMIN_ANALYTICS.COMPLAINTS}${withParams(params)}`),
  wards: (params: DateRangeParams) =>
    get<any>(`${API_ENDPOINTS.ADMIN_ANALYTICS.WARDS}${withParams(params)}`),
  employees: () =>
    get<any>(API_ENDPOINTS.ADMIN_ANALYTICS.EMPLOYEES),
  attention: () =>
    get<any>(API_ENDPOINTS.ADMIN_ANALYTICS.ATTENTION),
  complaintDetail: (id: string) =>
    get<any>(API_ENDPOINTS.ADMIN_ANALYTICS.COMPLAINT_DETAIL(id)),
};
