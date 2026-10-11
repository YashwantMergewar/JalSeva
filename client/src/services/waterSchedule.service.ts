import { apiClient, getApiErrorMessage } from "../api/client";
import { API_ENDPOINTS } from "../api/endpoints";

export interface DispatchInfo {
  id: string | null;
  dispatchStatus: "PENDING" | "DISPATCHED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  statusLabel: string;
  startedAt: string | null;
  completedAt: string | null;
  remarks: string | null;
  plumber: { id: string; fullname: string } | null;
}

export interface BackendScheduleItem {
  id: string;
  wardId: string;
  wardNumber: number | null;
  wardName: string;
  wardDescription: string | null;
  scheduledDate: string;
  startTimeRaw: string;
  endTimeRaw: string;
  startTime: string;
  endTime: string;
  duration: string;
  durationMinutes: number;
  status: "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED";
  isCancelled: boolean;
  isRescheduled: boolean;
  rescheduleReason: string | null;
  originalStartTime: string | null;
  originalEndTime: string | null;
  dispatch: DispatchInfo;
  createdAt: string;
  updatedAt: string;
}

export interface PlumberDispatch {
  id: string;
  scheduleId: string;
  dispatchStatus: "PENDING" | "DISPATCHED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  statusLabel: string;
  actualStartTime: string | null;
  actualEndTime: string | null;
  startedAt: string | null;
  completedAt: string | null;
  remarks: string | null;
  schedule: BackendScheduleItem;
  plumber: { id: string; fullname: string; email: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface WaterScheduleItem {
  id: string;
  wardNumber: number;
  wardName: string;
  areaName: string;
  date: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  duration: string;
  status: "Scheduled" | "Ongoing" | "Completed" | "Delayed" | "Cancelled" | "Upcoming";
  dispatchStatus?: string;
  dispatchStatusLabel?: string;
  rescheduleReason?: string | null;
  pressureLevel?: "Normal" | "High" | "Low";
  isCitizenWard?: boolean;
}

export interface WaterAnnouncement {
  id: string;
  title: string;
  description: string;
  wardAffected?: string;
  severity: "info" | "warning" | "urgent";
  validUntil: string;
  date: string;
}

// 15 Wards for the municipality
export const MUNICIPAL_WARDS = [
  { id: 1, name: "Ward 1 - Old City / Market" },
  { id: 2, name: "Ward 2 - Gandhi Nagar" },
  { id: 3, name: "Ward 3 - Shivaji Chowk" },
  { id: 4, name: "Ward 4 - Sector 12, Phase 2" },
  { id: 5, name: "Ward 5 - Sector 15, Vasant Vihar" },
  { id: 6, name: "Ward 6 - Sector 4, Industrial Area" },
  { id: 7, name: "Ward 7 - Sector 8, Civil Lines" },
  { id: 8, name: "Ward 8 - Ram Nagar" },
  { id: 9, name: "Ward 9 - Subhash Colony" },
  { id: 10, name: "Ward 10 - Tilak Road" },
  { id: 11, name: "Ward 11 - Green Park" },
  { id: 12, name: "Ward 12 - Model Town" },
  { id: 13, name: "Ward 13 - Station Road" },
  { id: 14, name: "Ward 14 - Nehru Nagar" },
  { id: 15, name: "Ward 15 - Bypass Extension" },
];

export const mockAnnouncement: WaterAnnouncement = {
  id: "ann-01",
  title: "Important Announcement",
  description: "Scheduled maintenance on main line. Supply in Sector 4 will be delayed by 2 hours today.",
  wardAffected: "Ward 6 / Sector 4",
  severity: "urgent",
  validUntil: "Today, 6:00 PM",
  date: "Today",
};

export const mockServiceAnnouncement = {
  title: "Service Announcement",
  description: "Scheduled maintenance in Sector 4 on coming Sunday. Water supply may be affected between 10 AM and 2 PM.",
  ward: "Sector 4",
};

export const mockTodaySchedules: WaterScheduleItem[] = [
  {
    id: "sch-01",
    wardNumber: 4,
    wardName: "Ward 4",
    areaName: "Sector 12, Phase 2",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "6:00 AM",
    endTime: "7:00 AM",
    duration: "1 Hour",
    status: "Ongoing",
    pressureLevel: "Normal",
    isCitizenWard: true,
  },
  {
    id: "sch-02",
    wardNumber: 5,
    wardName: "Ward 5",
    areaName: "Sector 15, Vasant Vihar",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "10:00 AM",
    endTime: "11:00 AM",
    duration: "1 Hour",
    status: "Upcoming",
    pressureLevel: "Normal",
  },
  {
    id: "sch-03",
    wardNumber: 6,
    wardName: "Ward 6",
    areaName: "Sector 4, Industrial Area",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "2:00 PM",
    endTime: "3:00 PM",
    duration: "1 Hour",
    status: "Delayed",
    pressureLevel: "Low",
  },
  {
    id: "sch-04",
    wardNumber: 7,
    wardName: "Ward 7",
    areaName: "Sector 8, Civil Lines",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "6:00 PM",
    endTime: "7:00 PM",
    duration: "1 Hour",
    status: "Scheduled",
    pressureLevel: "Normal",
  },
  {
    id: "sch-05",
    wardNumber: 1,
    wardName: "Ward 1",
    areaName: "Old City Market",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "5:00 AM",
    endTime: "6:00 AM",
    duration: "1 Hour",
    status: "Completed",
    pressureLevel: "Normal",
  },
  {
    id: "sch-06",
    wardNumber: 2,
    wardName: "Ward 2",
    areaName: "Gandhi Nagar",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "7:30 AM",
    endTime: "8:30 AM",
    duration: "1 Hour",
    status: "Completed",
    pressureLevel: "Normal",
  },
  {
    id: "sch-07",
    wardNumber: 8,
    wardName: "Ward 8",
    areaName: "Ram Nagar",
    date: "Today",
    dayOfWeek: "Tuesday",
    startTime: "8:00 PM",
    endTime: "9:00 PM",
    duration: "1 Hour",
    status: "Scheduled",
    pressureLevel: "Normal",
  },
];

export const mockUpcomingSchedules: WaterScheduleItem[] = [
  {
    id: "sch-up-01",
    wardNumber: 4,
    wardName: "Ward 4",
    areaName: "Sector 12, Phase 2",
    date: "Tomorrow",
    dayOfWeek: "Wednesday",
    startTime: "6:00 AM",
    endTime: "7:00 AM",
    duration: "1 Hour",
    status: "Scheduled",
    isCitizenWard: true,
  },
  {
    id: "sch-up-02",
    wardNumber: 5,
    wardName: "Ward 5",
    areaName: "Sector 15, Vasant Vihar",
    date: "Tomorrow",
    dayOfWeek: "Wednesday",
    startTime: "10:00 AM",
    endTime: "11:00 AM",
    duration: "1 Hour",
    status: "Scheduled",
  },
  {
    id: "sch-up-03",
    wardNumber: 6,
    wardName: "Ward 6",
    areaName: "Sector 4, Industrial Area",
    date: "Tomorrow",
    dayOfWeek: "Wednesday",
    startTime: "2:00 PM",
    endTime: "3:00 PM",
    duration: "1 Hour",
    status: "Scheduled",
  },
  {
    id: "sch-up-04",
    wardNumber: 4,
    wardName: "Ward 4",
    areaName: "Sector 12, Phase 2",
    date: "Thursday",
    dayOfWeek: "Thursday",
    startTime: "6:00 AM",
    endTime: "7:00 AM",
    duration: "1 Hour",
    status: "Scheduled",
    isCitizenWard: true,
  },
];

export const mockWeeklySchedules = [
  { day: "Monday", time: "6:00 AM - 7:00 AM", status: "Completed", date: "Oct 23" },
  { day: "Tuesday", time: "6:00 AM - 7:00 AM", status: "Ongoing", date: "Oct 24" },
  { day: "Wednesday", time: "6:00 AM - 7:00 AM", status: "Scheduled", date: "Oct 25" },
  { day: "Thursday", time: "6:00 AM - 7:00 AM", status: "Scheduled", date: "Oct 26" },
  { day: "Friday", time: "6:00 AM - 7:00 AM", status: "Scheduled", date: "Oct 27" },
  { day: "Saturday", time: "6:00 AM - 7:00 AM", status: "Scheduled", date: "Oct 28" },
  { day: "Sunday (Maint)", time: "8:00 AM - 9:00 AM", status: "Rescheduled", date: "Oct 29" },
];

/** Convert backend schedule item to frontend screen model */
function mapBackendToScreenItem(item: BackendScheduleItem): WaterScheduleItem {
  let mappedStatus: WaterScheduleItem["status"] = "Scheduled";
  if (item.status === "ONGOING") mappedStatus = "Ongoing";
  else if (item.status === "COMPLETED") mappedStatus = "Completed";
  else if (item.status === "CANCELLED") mappedStatus = "Cancelled";
  else if (item.isRescheduled) mappedStatus = "Delayed";

  const dateObj = new Date(item.scheduledDate);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const dayOfWeek = days[dateObj.getDay()] || "Today";

  return {
    id: item.id,
    wardNumber: item.wardNumber ?? 1,
    wardName: item.wardName,
    areaName: item.wardDescription || item.wardName,
    date: item.scheduledDate,
    dayOfWeek,
    startTime: item.startTime,
    endTime: item.endTime,
    duration: item.duration,
    status: mappedStatus,
    dispatchStatus: item.dispatch?.dispatchStatus,
    dispatchStatusLabel: item.dispatch?.statusLabel,
    rescheduleReason: item.rescheduleReason,
    pressureLevel: "Normal",
    isCitizenWard: false,
  };
}

export const waterScheduleService = {
  /**
   * Fetch all 15 municipal wards
   */
  getWards: async (): Promise<any[]> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: any[] }>(API_ENDPOINTS.PUBLIC.WARDS);
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        return res.data.data.map((w) => ({
          id: String(w.number || w.wardNumber),
          code: `W-${String(w.number || w.wardNumber).padStart(2, "0")}`,
          number: w.number || w.wardNumber,
          name: w.name,
          sectorName: w.sectorName || w.description || w.name,
          fullName: w.fullName || w.description || `${w.name} - Municipal Ward`,
        }));
      }
    } catch {
      // Fallback
    }
    const { MUNICIPAL_WARDS: wards } = await import("../data/mockWards");
    return wards;
  },

  /**
   * Fetch all schedules with real API calling and fallback
   */
  getTodaySchedules: async (wardNumber?: number): Promise<WaterScheduleItem[]> => {
    try {
      const url = wardNumber
        ? `${API_ENDPOINTS.PUBLIC.SCHEDULES}?wardNumber=${wardNumber}`
        : API_ENDPOINTS.PUBLIC.SCHEDULES;
      const res = await apiClient.get<{ success: boolean; data: BackendScheduleItem[] }>(url);
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        return res.data.data.map(mapBackendToScreenItem);
      }
    } catch {
      // Fallback to local mock data on network error
    }
    return Promise.resolve(mockTodaySchedules);
  },

  getCitizenActiveSchedule: async (): Promise<WaterScheduleItem> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: BackendScheduleItem[] }>(
        API_ENDPOINTS.PUBLIC.SCHEDULES
      );
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        return mapBackendToScreenItem(res.data.data[0]!);
      }
    } catch {
      // Fallback
    }
    return Promise.resolve(mockTodaySchedules[0]!);
  },

  getUpcomingSchedules: async (): Promise<WaterScheduleItem[]> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: BackendScheduleItem[] }>(
        API_ENDPOINTS.PUBLIC.SCHEDULES
      );
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        return res.data.data.map(mapBackendToScreenItem);
      }
    } catch {
      // Fallback
    }
    return Promise.resolve(mockUpcomingSchedules);
  },

  getWeeklySchedules: async () => {
    return Promise.resolve(mockWeeklySchedules);
  },

  getAnnouncement: async (): Promise<WaterAnnouncement> => {
    return Promise.resolve(mockAnnouncement);
  },

  /**
   * Fetch all backend schedule records (for Engineer & staff screens)
   */
  fetchSchedules: async (filters?: { wardId?: string; date?: string; status?: string }): Promise<BackendScheduleItem[]> => {
    const params = new URLSearchParams();
    if (filters?.wardId) params.append("wardId", filters.wardId);
    if (filters?.date) params.append("date", filters.date);
    if (filters?.status) params.append("status", filters.status);

    const query = params.toString();
    const url = query ? `${API_ENDPOINTS.WATER_SCHEDULES.BASE}?${query}` : API_ENDPOINTS.WATER_SCHEDULES.BASE;
    const res = await apiClient.get<{ success: boolean; data: BackendScheduleItem[] }>(url);
    return res.data?.data || [];
  },

  /**
   * Fetch single schedule by ID
   */
  fetchScheduleById: async (scheduleId: string): Promise<BackendScheduleItem> => {
    const res = await apiClient.get<{ success: boolean; data: BackendScheduleItem }>(
      API_ENDPOINTS.WATER_SCHEDULES.BY_ID(scheduleId)
    );
    return res.data.data;
  },

  /**
   * Engineer creates a new schedule
   */
  createSchedule: async (payload: {
    wardId: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    remarks?: string;
  }): Promise<BackendScheduleItem> => {
    const res = await apiClient.post<{ success: boolean; data: BackendScheduleItem }>(
      API_ENDPOINTS.WATER_SCHEDULES.BASE,
      payload
    );
    return res.data.data;
  },

  /**
   * Engineer reschedules a water window with mandatory reason
   */
  rescheduleSchedule: async (
    scheduleId: string,
    payload: {
      newStartTime: string;
      newEndTime: string;
      reason: string;
      newDate?: string;
    }
  ): Promise<BackendScheduleItem> => {
    const res = await apiClient.patch<{ success: boolean; data: BackendScheduleItem }>(
      API_ENDPOINTS.WATER_SCHEDULES.RESCHEDULE(scheduleId),
      payload
    );
    return res.data.data;
  },

  /**
   * Engineer cancels a schedule
   */
  cancelSchedule: async (
    scheduleId: string,
    payload: { reason?: string }
  ): Promise<BackendScheduleItem> => {
    const res = await apiClient.patch<{ success: boolean; data: BackendScheduleItem }>(
      API_ENDPOINTS.WATER_SCHEDULES.CANCEL(scheduleId),
      payload
    );
    return res.data.data;
  },

  /**
   * Fetch dispatches for Plumber
   */
  fetchPlumberDispatches: async (filters?: { status?: string; wardId?: string }): Promise<PlumberDispatch[]> => {
    const params = new URLSearchParams();
    if (filters?.status) params.append("status", filters.status);
    if (filters?.wardId) params.append("wardId", filters.wardId);

    const query = params.toString();
    const url = query ? `${API_ENDPOINTS.PLUMBER.DISPATCHES}?${query}` : API_ENDPOINTS.PLUMBER.DISPATCHES;
    const res = await apiClient.get<{ success: boolean; data: PlumberDispatch[] }>(url);
    return res.data?.data || [];
  },

  /**
   * Plumber starts dispatch
   */
  startDispatch: async (dispatchId: string, payload?: { remarks?: string }): Promise<PlumberDispatch> => {
    const res = await apiClient.patch<{ success: boolean; data: PlumberDispatch }>(
      API_ENDPOINTS.PLUMBER.START(dispatchId),
      payload || {}
    );
    return res.data.data;
  },

  /**
   * Plumber completes dispatch
   */
  completeDispatch: async (dispatchId: string, payload?: { remarks?: string }): Promise<PlumberDispatch> => {
    const res = await apiClient.patch<{ success: boolean; data: PlumberDispatch }>(
      API_ENDPOINTS.PLUMBER.COMPLETE(dispatchId),
      payload || {}
    );
    return res.data.data;
  },
};
