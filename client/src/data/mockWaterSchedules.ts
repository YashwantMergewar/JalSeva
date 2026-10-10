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

export const CALENDAR_DAYS: CalendarDay[] = [
  { dateKey: "2026-10-07", dayLabel: "TODAY", dateDisplay: "Oct 7", fullDate: "Wednesday, October 7", isToday: true },
  { dateKey: "2026-10-08", dayLabel: "THU", dateDisplay: "Oct 8", fullDate: "Thursday, October 8", isToday: false },
  { dateKey: "2026-10-09", dayLabel: "FRI", dateDisplay: "Oct 9", fullDate: "Friday, October 9", isToday: false },
  { dateKey: "2026-10-10", dayLabel: "SAT", dateDisplay: "Oct 10", fullDate: "Saturday, October 10", isToday: false },
  { dateKey: "2026-10-11", dayLabel: "SUN", dateDisplay: "Oct 11", fullDate: "Sunday, October 11", isToday: false },
  { dateKey: "2026-10-12", dayLabel: "MON", dateDisplay: "Oct 12", fullDate: "Monday, October 12", isToday: false },
  { dateKey: "2026-10-13", dayLabel: "TUE", dateDisplay: "Oct 13", fullDate: "Tuesday, October 13", isToday: false },
];

export const MOCK_WARD_SCHEDULES: WardScheduleGroup[] = Array.from({ length: 15 }, (_, i) => {
  const wardNum = i + 1;
  const wardId = String(wardNum);

  // Ward 5 has the delayed / rescheduled state as in the Stitch reference
  if (wardNum === 5) {
    return {
      wardId: "5",
      schedules: [
        {
          id: "sch-w5-01",
          wardId: "5",
          dateKey: "2026-10-07",
          dayLabel: "TODAY",
          dateDisplay: "Oct 7",
          dayOfWeek: "Wednesday",
          fullDate: "Wednesday, October 7",
          startTime: "09:00 AM",
          endTime: "10:00 AM",
          duration: "1 hour",
          status: "Delayed",
          isRescheduled: true,
          originalStartTime: "07:00 AM",
          originalEndTime: "08:00 AM",
          reason: "Emergency maintenance work on the feeder pipeline valve near Sector 4 intersection.",
          pressureLevel: "2.4 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          impactedSubLocalities: "Ward 5 (North Sector, Sub-Zone B, Krishna Nagar Blocks A-C)",
          impactedChips: ["North Sector", "Sub-Zone B", "Krishna Nagar A-C"],
          bulletinTime: "Municipal Water Works • Today, 06:30 AM Bulletin",
          delayNotice: "+2 Hrs Adjusted",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Regular Supply",
          updatedAt: "2026-10-07T06:30:00Z",
        },
        {
          id: "sch-w5-02",
          wardId: "5",
          dateKey: "2026-10-08",
          dayLabel: "THU",
          dateDisplay: "Oct 8",
          dayOfWeek: "Thursday",
          fullDate: "Thursday, October 8",
          startTime: "07:00 AM",
          endTime: "08:00 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.5 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Regular Supply",
          updatedAt: "2026-10-06T12:00:00Z",
        },
        {
          id: "sch-w5-03",
          wardId: "5",
          dateKey: "2026-10-09",
          dayLabel: "FRI",
          dateDisplay: "Oct 9",
          dayOfWeek: "Friday",
          fullDate: "Friday, October 9",
          startTime: "07:00 AM",
          endTime: "08:00 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.4 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Regular Supply",
          updatedAt: "2026-10-06T12:00:00Z",
        },
        {
          id: "sch-w5-04",
          wardId: "5",
          dateKey: "2026-10-10",
          dayLabel: "SAT",
          dateDisplay: "Oct 10",
          dayOfWeek: "Saturday",
          fullDate: "Saturday, October 10",
          startTime: "07:30 AM",
          endTime: "08:30 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.4 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Weekend Adjustment",
          updatedAt: "2026-10-06T12:00:00Z",
        },
        {
          id: "sch-w5-05",
          wardId: "5",
          dateKey: "2026-10-11",
          dayLabel: "SUN",
          dateDisplay: "Oct 11",
          dayOfWeek: "Sunday",
          fullDate: "Sunday, October 11",
          startTime: "08:00 AM",
          endTime: "09:00 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.3 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Weekend Adjustment",
          updatedAt: "2026-10-06T12:00:00Z",
        },
        {
          id: "sch-w5-06",
          wardId: "5",
          dateKey: "2026-10-12",
          dayLabel: "MON",
          dateDisplay: "Oct 12",
          dayOfWeek: "Monday",
          fullDate: "Monday, October 12",
          startTime: "07:00 AM",
          endTime: "08:00 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.4 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Regular Supply",
          updatedAt: "2026-10-06T12:00:00Z",
        },
        {
          id: "sch-w5-07",
          wardId: "5",
          dateKey: "2026-10-13",
          dayLabel: "TUE",
          dateDisplay: "Oct 13",
          dayOfWeek: "Tuesday",
          fullDate: "Tuesday, October 13",
          startTime: "07:00 AM",
          endTime: "08:00 AM",
          duration: "1 hr",
          status: "Scheduled",
          isRescheduled: false,
          pressureLevel: "2.4 bar",
          pressureStatus: "Standard Municipal",
          primaryLine: "Feeder Line 2",
          lineType: "Gravity Main",
          supplyCategory: "MORNING WATER RELEASE",
          supplyTag: "Regular Supply",
          updatedAt: "2026-10-06T12:00:00Z",
        },
      ],
    };
  }

  // Ward 1 has 06:00 AM - 08:30 AM (as in Screen 1)
  const isWard1 = wardNum === 1;
  const startHour = isWard1 ? "06:00 AM" : wardNum % 2 === 0 ? "06:30 AM" : "07:00 AM";
  const endHour = isWard1 ? "08:30 AM" : wardNum % 2 === 0 ? "07:30 AM" : "08:00 AM";
  const duration = isWard1 ? "2.5 hours" : "1 hour";

  return {
    wardId,
    schedules: CALENDAR_DAYS.map((day, dIdx) => ({
      id: `sch-w${wardNum}-0${dIdx + 1}`,
      wardId,
      dateKey: day.dateKey,
      dayLabel: day.dayLabel,
      dateDisplay: day.dateDisplay,
      dayOfWeek: day.fullDate.split(",")[0],
      fullDate: day.fullDate,
      startTime: day.dayLabel === "SAT" || day.dayLabel === "SUN" ? "07:30 AM" : startHour,
      endTime: day.dayLabel === "SAT" || day.dayLabel === "SUN" ? "08:30 AM" : endHour,
      duration: day.dayLabel === "SAT" || day.dayLabel === "SUN" ? "1 hr" : duration,
      status: "Scheduled",
      isRescheduled: false,
      pressureLevel: "2.4 bar",
      pressureStatus: "Regular Pressure",
      primaryLine: `Feeder Line ${((wardNum % 4) + 1)}`,
      lineType: "Gravity Main",
      supplyCategory: "MORNING WATER RELEASE",
      supplyTag: day.dayLabel === "SAT" || day.dayLabel === "SUN" ? "Weekend Adjustment" : "Regular Supply",
      updatedAt: "2026-10-06T12:00:00Z",
    })),
  };
});
