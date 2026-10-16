export interface ScheduleItem {
  id: string;
  wardId: string;
  dateKey: string;
  dayLabel: string;
  dateDisplay: string;
  dayOfWeek: string;
  fullDate: string;
  startTime: string;
  endTime: string;
  duration: string;
  status: "Scheduled" | "Ongoing" | "Completed" | "Delayed" | "Cancelled";
  isRescheduled: boolean;
  reason?: string;
  originalStartTime?: string;
  originalEndTime?: string;
  pressureLevel?: string;
  pressureStatus?: string;
  primaryLine?: string;
  lineType?: string;
  impactedSubLocalities?: string;
  impactedChips?: string[];
  bulletinTime?: string;
  delayNotice?: string;
  supplyCategory?: string;
  supplyTag?: string;
  updatedAt: string;
}

export interface WardScheduleGroup {
  wardId: string;
  schedules: ScheduleItem[];
}

export interface CalendarDay {
  dateKey: string;
  dayLabel: string;
  dateDisplay: string;
  fullDate: string;
  isToday: boolean;
}

export function getDynamicCalendarDays(): CalendarDay[] {
  const days: CalendarDay[] = [];
  const now = new Date();
  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const fullDays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const dayLabel = i === 0 ? "TODAY" : (dayNames[d.getDay()] || "DAY");
    const dateDisplay = `${months[d.getMonth()]} ${d.getDate()}`;
    const fullDate = `${fullDays[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
    days.push({
      dateKey,
      dayLabel,
      dateDisplay,
      fullDate,
      isToday: i === 0,
    });
  }
  return days;
}

export const CALENDAR_DAYS: CalendarDay[] = getDynamicCalendarDays();

// Empty array: mock dummy static timings have been removed
export const MOCK_WARD_SCHEDULES: WardScheduleGroup[] = [];
