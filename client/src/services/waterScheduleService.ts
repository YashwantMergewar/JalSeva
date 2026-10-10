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

export const waterScheduleService = {
  /**
   * Returns all 15 municipal wards
   */
  getWards: async (): Promise<Ward[]> => {
    return Promise.resolve(MUNICIPAL_WARDS);
  },

  /**
   * Retrieves a ward by its ID or number
   */
  getWardById: async (wardId: string | number): Promise<Ward | undefined> => {
    return Promise.resolve(getWardById(wardId));
  },

  /**
   * Retrieves schedules for a specific ward and selected dateKey.
   * Defaults to Today's date (2026-10-07) if dateKey is omitted.
   */
  getWardScheduleOverview: async (
    wardId: string,
    dateKey: string = "2026-10-07"
  ): Promise<WardScheduleDetails | null> => {
    const ward = getWardById(wardId);
    if (!ward) return null;

    const group = MOCK_WARD_SCHEDULES.find((g) => g.wardId === String(wardId));
    const schedules = group ? group.schedules : [];

    const selectedSchedule =
      schedules.find((s) => s.dateKey === dateKey) || schedules[0];
    const todaySchedule = schedules.find((s) => s.dateKey === "2026-10-07");
    const upcomingSchedules = schedules.filter(
      (s) => s.dateKey !== "2026-10-07"
    );

    return Promise.resolve({
      ward,
      selectedSchedule,
      todaySchedule,
      upcomingSchedules,
      calendarDays: CALENDAR_DAYS,
    });
  },

  /**
   * Retrieves detailed schedule information for Screen 4
   */
  getScheduleDetail: async (
    wardId: string,
    scheduleId: string
  ): Promise<{ ward: Ward; schedule: ScheduleItem } | null> => {
    const ward = getWardById(wardId);
    if (!ward) return null;

    const group = MOCK_WARD_SCHEDULES.find((g) => g.wardId === String(wardId));
    if (!group) return null;

    const schedule =
      group.schedules.find((s) => s.id === scheduleId) || group.schedules[0];

    return Promise.resolve({
      ward,
      schedule,
    });
  },

  /**
   * Retrieves the calendar days
   */
  getCalendarDays: (): CalendarDay[] => {
    return CALENDAR_DAYS;
  },
};
