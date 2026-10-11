import { apiClient } from "../api/client";
import { API_ENDPOINTS } from "../api/endpoints";
import { MUNICIPAL_WARDS, Ward, getWardById } from "../data/mockWards";
import {
  CALENDAR_DAYS,
  CalendarDay,
  MOCK_WARD_SCHEDULES,
  ScheduleItem,
} from "../data/mockWaterSchedules";

export interface WardScheduleDetails {
  ward: Ward;
  selectedSchedule?: ScheduleItem;
  todaySchedule?: ScheduleItem;
  upcomingSchedules: ScheduleItem[];
  calendarDays: CalendarDay[];
}

function mapBackendToGuestScheduleItem(backendItem: any, fallbackWardId: string): ScheduleItem {
  let mappedStatus: ScheduleItem["status"] = "Scheduled";
  if (backendItem.status === "ONGOING") mappedStatus = "Ongoing";
  else if (backendItem.status === "COMPLETED") mappedStatus = "Completed";
  else if (backendItem.status === "CANCELLED") mappedStatus = "Cancelled";
  else if (backendItem.isRescheduled) mappedStatus = "Delayed";

  const dateObj = new Date(backendItem.scheduledDate);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const dayOfWeek = days[dateObj.getDay()] || "Wednesday";

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthStr = months[dateObj.getMonth()] || "Oct";
  const dayNum = dateObj.getDate();

  return {
    id: backendItem.id,
    wardId: String(backendItem.wardNumber || fallbackWardId),
    dateKey: backendItem.scheduledDate,
    dayLabel: "TODAY",
    dateDisplay: `${monthStr} ${dayNum}`,
    dayOfWeek,
    fullDate: `${dayOfWeek}, ${monthStr} ${dayNum}`,
    startTime: backendItem.startTime,
    endTime: backendItem.endTime,
    duration: backendItem.duration,
    status: mappedStatus,
    isRescheduled: !!backendItem.isRescheduled,
    reason: backendItem.rescheduleReason || undefined,
    originalStartTime: backendItem.originalStartTime || undefined,
    originalEndTime: backendItem.originalEndTime || undefined,
    delayNotice: backendItem.isRescheduled ? "Revised Window" : undefined,
    bulletinTime: backendItem.isRescheduled ? "Bulletin: Updated by Jal Board Engineer" : undefined,
    pressureLevel: "2.4 bar",
    pressureStatus: "Standard Municipal",
    primaryLine: "Feeder Line 2",
    lineType: "Gravity Main",
    supplyCategory: "MUNICIPAL WATER RELEASE",
    updatedAt: backendItem.updatedAt,
  };
}

export const waterScheduleService = {
  /**
   * Returns all 15 municipal wards from backend with fallback
   */
  getWards: async (): Promise<Ward[]> => {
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
    return Promise.resolve(MUNICIPAL_WARDS);
  },

  /**
   * Retrieves a ward by its ID or number
   */
  getWardById: async (wardId: string | number): Promise<Ward | undefined> => {
    const wards = await waterScheduleService.getWards();
    const normalizedId = String(wardId);
    return wards.find((w) => w.id === normalizedId || String(w.number) === normalizedId);
  },

  /**
   * Retrieves schedules for a specific ward and selected dateKey.
   */
  getWardScheduleOverview: async (
    wardId: string,
    dateKey: string = "2026-10-07"
  ): Promise<WardScheduleDetails | null> => {
    const ward = await waterScheduleService.getWardById(wardId);
    if (!ward) return null;

    try {
      const res = await apiClient.get<{ success: boolean; data: any[] }>(
        API_ENDPOINTS.PUBLIC.WARD_SCHEDULES(wardId)
      );

      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        const mappedSchedules = res.data.data.map((item) =>
          mapBackendToGuestScheduleItem(item, wardId)
        );

        const selectedSchedule =
          mappedSchedules.find((s) => s.dateKey === dateKey) || mappedSchedules[0];
        const todaySchedule = mappedSchedules[0];
        const upcomingSchedules = mappedSchedules.slice(1);

        return {
          ward,
          selectedSchedule,
          todaySchedule,
          upcomingSchedules,
          calendarDays: CALENDAR_DAYS,
        };
      }
    } catch {
      // Offline / fallback to mock
    }

    // Fallback
    const group = MOCK_WARD_SCHEDULES.find((g) => g.wardId === String(wardId));
    const schedules = group ? group.schedules : [];

    const selectedSchedule =
      schedules.find((s) => s.dateKey === dateKey) || schedules[0];
    const todaySchedule = schedules.find((s) => s.dateKey === "2026-10-07");
    const upcomingSchedules = schedules.filter(
      (s) => s.dateKey !== "2026-10-07"
    );

    return {
      ward,
      selectedSchedule,
      todaySchedule,
      upcomingSchedules,
      calendarDays: CALENDAR_DAYS,
    };
  },

  /**
   * Retrieves detailed schedule information
   */
  getScheduleDetail: async (
    wardId: string,
    scheduleId: string
  ): Promise<{ ward: Ward; schedule: ScheduleItem } | null> => {
    const ward = await waterScheduleService.getWardById(wardId);
    if (!ward) return null;

    try {
      const res = await apiClient.get<{ success: boolean; data: any }>(
        API_ENDPOINTS.PUBLIC.SCHEDULE_BY_ID(scheduleId)
      );
      if (res.data?.success && res.data.data) {
        const schedule = mapBackendToGuestScheduleItem(res.data.data, wardId);
        return { ward, schedule };
      }
    } catch {
      // Offline fallback
    }

    const group = MOCK_WARD_SCHEDULES.find((g) => g.wardId === String(wardId));
    if (!group) return null;

    const schedule =
      group.schedules.find((s) => s.id === scheduleId) || group.schedules[0];

    if (!schedule) return null;

    return {
      ward,
      schedule,
    };
  },

  /**
   * Retrieves the calendar days
   */
  getCalendarDays: (): CalendarDay[] => {
    return CALENDAR_DAYS;
  },
};
