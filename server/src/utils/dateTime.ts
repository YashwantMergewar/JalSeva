/**
 * Utility functions for schedule date/time parsing, formatting, and dynamic status derivation.
 */

export function parseTimeToMinutes(timeStr: string): number {
  const trimmed = timeStr.trim().toUpperCase();
  const is12Hour = trimmed.includes("AM") || trimmed.includes("PM");

  if (is12Hour) {
    const isPM = trimmed.includes("PM");
    const clean = trimmed.replace("AM", "").replace("PM", "").trim();
    const parts = clean.split(":");
    const hStr = parts[0] ?? "0";
    const mStr = parts[1] ?? "0";
    let hours = parseInt(hStr, 10);
    const minutes = parseInt(mStr, 10);

    if (hours === 12) {
      hours = isPM ? 12 : 0;
    } else if (isPM) {
      hours += 12;
    }
    return hours * 60 + minutes;
  }

  // 24-hour format HH:mm or ISO
  if (timeStr.includes("T")) {
    const d = new Date(timeStr);
    return d.getHours() * 60 + d.getMinutes();
  }

  const parts = trimmed.split(":");
  const hStr = parts[0] ?? "0";
  const mStr = parts[1] ?? "0";
  const hours = parseInt(hStr, 10);
  const minutes = parseInt(mStr, 10);
  return hours * 60 + minutes;
}

export function formatMinutesTo12Hour(totalMinutes: number): string {
  const hours24 = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const padMin = minutes.toString().padStart(2, "0");
  const padHour = hours12.toString().padStart(2, "0");
  return `${padHour}:${padMin} ${period}`;
}

export function combineDateAndTimeToDate(dateInput: string | Date, timeInput: string | Date): Date {
  let baseDate: Date;
  if (typeof dateInput === "string") {
    // If YYYY-MM-DD
    const match = dateInput.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (match && match[1] && match[2] && match[3]) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      baseDate = new Date(year, month, day);
    } else {
      baseDate = new Date(dateInput);
    }
  } else {
    baseDate = new Date(dateInput.getTime());
  }

  let totalMinutes = 0;
  if (typeof timeInput === "string") {
    totalMinutes = parseTimeToMinutes(timeInput);
  } else {
    totalMinutes = timeInput.getHours() * 60 + timeInput.getMinutes();
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  baseDate.setHours(hours, minutes, 0, 0);
  return baseDate;
}

export function formatTimeDisplay(date: Date): string {
  return formatMinutesTo12Hour(date.getHours() * 60 + date.getMinutes());
}

/**
 * Calculates ScheduleStatus dynamically based on server time and configured window.
 * Rules:
 * - CANCELLED schedules remain CANCELLED.
 * - Before start time: SCHEDULED
 * - At or after start time and before end time: ONGOING
 * - At or after end time: COMPLETED
 */
export function deriveScheduleStatus(
  currentStatus: "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED",
  startTime: Date,
  endTime: Date,
  now: Date = new Date()
): "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED" {
  if (currentStatus === "CANCELLED") {
    return "CANCELLED";
  }

  const currentMs = now.getTime();
  const startMs = startTime.getTime();
  const endMs = endTime.getTime();

  if (currentMs < startMs) {
    return "SCHEDULED";
  }

  if (currentMs >= startMs && currentMs < endMs) {
    return "ONGOING";
  }

  return "COMPLETED";
}
