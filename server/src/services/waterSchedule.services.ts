import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import {
  combineDateAndTimeToDate,
  deriveScheduleStatus,
  formatTimeDisplay,
  getIsoDateString,
  parseIsoDate,
  parseTimeToMinutes,
} from "../utils/dateTime.js";
import { emitRealTimeEvent } from "../config/socket.js";
import { sendPushNotificationToUser } from "./pushNotification.services.js";
import type {
  CreateScheduleInput,
  RescheduleScheduleInput,
  CancelScheduleInput,
  SupplyWindowInput,
} from "../utils/validations/scheduleValidation.js";

/**
 * Formats a schedule for API responses, computing dynamic ScheduleStatus
 * and human-readable time strings while keeping planned schedule and field dispatch separate.
 */
export function formatScheduleResponse(schedule: any) {
  // Latest dispatch record
  const latestDispatch = Array.isArray(schedule.dispatches) && schedule.dispatches.length > 0
    ? schedule.dispatches[0]
    : null;

  const dynamicStatus = deriveScheduleStatus(
    schedule.status,
    new Date(schedule.startTime),
    new Date(schedule.endTime),
    new Date(),
    latestDispatch?.dispatchStatus ?? null
  );

  const durationMinutes = Math.round(
    (new Date(schedule.endTime).getTime() - new Date(schedule.startTime).getTime()) / (1000 * 60)
  );
  const durationText =
    durationMinutes >= 60
      ? `${Math.floor(durationMinutes / 60)} hr${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60} min` : ""}`
      : `${durationMinutes} min`;

  // Change history
  const latestChange = Array.isArray(schedule.changeHistory) && schedule.changeHistory.length > 0
    ? schedule.changeHistory[0]
    : null;

  const dateStr = schedule.scheduledDate instanceof Date
    ? (schedule.scheduledDate.toISOString().split("T")[0] ?? "")
    : String(schedule.scheduledDate).split("T")[0] ?? "";


  const isRescheduled = !!latestChange || (!!schedule.isOverride && dynamicStatus !== "CANCELLED");

  return {
    id: String(schedule.id),
    ruleId: schedule.ruleId ?? null,
    isOverride: !!schedule.isOverride,
    overrideReason: schedule.overrideReason ?? latestChange?.reason ?? null,
    wardId: schedule.wardId,
    wardNumber: schedule.ward?.wardNumber ?? null,
    wardName: schedule.ward?.name ?? `Ward ${schedule.wardNumber ?? ""}`,
    wardDescription: schedule.ward?.description ?? null,
    scheduledDate: dateStr,
    startTimeRaw: new Date(schedule.startTime).toISOString(),
    endTimeRaw: new Date(schedule.endTime).toISOString(),
    startTime: formatTimeDisplay(new Date(schedule.startTime)),
    endTime: formatTimeDisplay(new Date(schedule.endTime)),
    duration: durationText,
    durationMinutes,
    status: dynamicStatus, // Derived: SCHEDULED | ONGOING | COMPLETED | CANCELLED
    isCancelled: dynamicStatus === "CANCELLED",
    isRescheduled,
    rescheduleReason: schedule.overrideReason ?? latestChange?.reason ?? null,
    originalStartTime: latestChange?.oldStartTime ? formatTimeDisplay(new Date(latestChange.oldStartTime)) : null,
    originalEndTime: latestChange?.oldEndTime ? formatTimeDisplay(new Date(latestChange.oldEndTime)) : null,
    dispatch: latestDispatch
      ? {
          id: latestDispatch.id,
          dispatchStatus: latestDispatch.dispatchStatus,
          statusLabel: formatDispatchLabel(latestDispatch.dispatchStatus),
          startedAt: latestDispatch.startedAt ? new Date(latestDispatch.startedAt).toISOString() : null,
          completedAt: latestDispatch.completedAt ? new Date(latestDispatch.completedAt).toISOString() : null,
          remarks: latestDispatch.remarks ?? null,
          plumber: latestDispatch.plumber
            ? {
                id: latestDispatch.plumber.id,
                fullname: latestDispatch.plumber.fullname,
              }
            : null,
        }
      : {
          id: null,
          dispatchStatus: "PENDING",
          statusLabel: "Awaiting field confirmation",
          startedAt: null,
          completedAt: null,
          remarks: null,
          plumber: schedule.assignedPlumber
            ? {
                id: schedule.assignedPlumber.id,
                fullname: schedule.assignedPlumber.fullname,
              }
            : null,
        },
    createdAt: schedule.createdAt ? new Date(schedule.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: schedule.updatedAt ? new Date(schedule.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export function formatDispatchLabel(status: string): string {
  switch (status) {
    case "PENDING":
      return "Awaiting field confirmation";
    case "DISPATCHED":
    case "IN_PROGRESS":
      return "Dispatch started — confirmed by Plumber";
    case "COMPLETED":
      return "Dispatch completed — confirmed by Plumber";
    case "CANCELLED":
      return "Dispatch cancelled";
    default:
      return status;
  }
}

/**
 * Service: List all active Plumbers for Engineer assignment dropdown
 */
export async function getPlumbersService() {
  const plumbers = await prisma.user.findMany({
    where: {
      userType: "EMPLOYEE",
      isActive: true,
      role: {
        name: "PLUMBER",
      },
    },
    select: {
      id: true,
      fullname: true,
      email: true,
      employeeId: true,
      mobile_no: true,
    },
    orderBy: { fullname: "asc" },
  });
  return plumbers;
}

/**
 * Helper: Validate that a window's end time is after start time
 */
function validateWindowTimes(startTime: string, endTime: string) {
  const startMins = parseTimeToMinutes(startTime);
  const endMins = parseTimeToMinutes(endTime);
  if (endMins <= startMins) {
    throw new ApiError(400, `End time (${endTime}) must be later than start time (${startTime}).`);
  }
}

/**
 * Helper: Check for internal overlaps between multiple windows
 */
function checkInternalWindowsOverlap(windows: SupplyWindowInput[]) {
  for (let i = 0; i < windows.length; i++) {
    const w1 = windows[i]!;
    validateWindowTimes(w1.startTime, w1.endTime);
    const start1 = parseTimeToMinutes(w1.startTime);
    const end1 = parseTimeToMinutes(w1.endTime);

    for (let j = i + 1; j < windows.length; j++) {
      const w2 = windows[j]!;
      const start2 = parseTimeToMinutes(w2.startTime);
      const end2 = parseTimeToMinutes(w2.endTime);

      // Overlap condition: start1 < end2 && start2 < end1
      if (start1 < end2 && start2 < end1) {
        throw new ApiError(
          400,
          `Configured time windows overlap: "${w1.startTime} - ${w1.endTime}" conflicts with "${w2.startTime} - ${w2.endTime}".`
        );
      }
    }
  }
}

/**
 * Service: Create a new water supply schedule (Engineer only)
 * Creates recurring rule(s) and materializes today's operational dispatch occurrences
 * instead of generating duplicate database cards for every future date.
 */
export async function createWaterScheduleService(
  input: CreateScheduleInput,
  createdByUserId: string
) {
  // 1. Resolve ward by UUID or wardNumber
  let ward = await prisma.ward.findUnique({
    where: { id: input.wardId },
  });

  if (!ward) {
    const numericWard = parseInt(input.wardId, 10);
    if (!isNaN(numericWard)) {
      ward = await prisma.ward.findFirst({
        where: { wardNumber: numericWard },
      });
    }
  }

  if (!ward) {
    throw new ApiError(404, `Ward with ID or number "${input.wardId}" not found`);
  }

  // 2. Normalize windows
  let windows: SupplyWindowInput[] = [];
  if (Array.isArray(input.windows) && input.windows.length > 0) {
    windows = input.windows;
  } else if (input.startTime && input.endTime) {
    windows = [
      {
        startTime: input.startTime,
        endTime: input.endTime,
        plumberId: input.plumberId || input.defaultPlumberId,
        remarks: input.remarks,
      },
    ];
  }

  if (windows.length === 0) {
    throw new ApiError(400, "At least one daily water supply window is required.");
  }

  // Check end > start and internal overlaps
  checkInternalWindowsOverlap(windows);

  // 3. Resolve plumber(s)
  const defaultPlumberId = input.defaultPlumberId || input.plumberId;
  for (const win of windows) {
    const targetPlumberId = win.plumberId || defaultPlumberId;
    if (!targetPlumberId) {
      throw new ApiError(400, "Please select an assigned plumber for each water supply window.");
    }
    const plumberUser = await prisma.user.findUnique({
      where: { id: targetPlumberId },
      include: { role: true },
    });
    if (!plumberUser || plumberUser.role?.name !== "PLUMBER") {
      throw new ApiError(400, `The selected user "${targetPlumberId}" does not exist or does not have the PLUMBER role.`);
    }
    win.plumberId = targetPlumberId;
  }

  // 4. Resolve date range & days of week
  const startDateStr = input.startDate || input.scheduledDate || getIsoDateString();
  const startDateObj = parseIsoDate(startDateStr);
  const endDateObj = input.endDate ? parseIsoDate(input.endDate) : null;
  const daysOfWeek = input.daysOfWeek && input.daysOfWeek.length > 0 ? input.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];

  // 5. Check conflict with existing active recurring rules for this ward
  const existingRules = await prisma.waterScheduleRule.findMany({
    where: {
      wardId: ward.id,
      isActive: true,
      OR: [
        { effectiveEndDate: null },
        { effectiveEndDate: { gte: startDateObj } },
      ],
    },
  });

  for (const win of windows) {
    const wStart = parseTimeToMinutes(win.startTime);
    const wEnd = parseTimeToMinutes(win.endTime);

    for (const rule of existingRules) {
      // Check if days of week overlap
      const daysOverlap = rule.daysOfWeek.some((d) => daysOfWeek.includes(d));
      if (!daysOverlap) continue;

      const rStart = parseTimeToMinutes(rule.startTime);
      const rEnd = parseTimeToMinutes(rule.endTime);

      if (wStart < rEnd && rStart < wEnd) {
        throw new ApiError(
          409,
          `A conflicting schedule rule already exists for ${ward.name} during ${rule.startTime} - ${rule.endTime}.`
        );
      }
    }
  }

  // 6. Execute Transaction: Create rules and materialize today's dispatch task
  const todayStr = getIsoDateString();
  const todayDateObj = parseIsoDate(todayStr);
  const todayDayOfWeek = todayDateObj.getDay();

  const isTodayInRange =
    todayDateObj >= startDateObj &&
    (!endDateObj || todayDateObj <= endDateObj) &&
    daysOfWeek.includes(todayDayOfWeek);

  const createdOccurrences: any[] = [];

  await prisma.$transaction(async (tx) => {
    for (const win of windows) {
      const rule = await tx.waterScheduleRule.create({
        data: {
          wardId: ward.id,
          effectiveStartDate: startDateObj,
          effectiveEndDate: endDateObj,
          daysOfWeek,
          startTime: win.startTime,
          endTime: win.endTime,
          assignedPlumberId: win.plumberId!,
          remarks: win.remarks ?? input.remarks ?? null,
          createdBy: createdByUserId,
          isActive: true,
        },
      });

      // Materialize operational occurrence for today if applicable
      if (isTodayInRange) {
        const startDateTime = combineDateAndTimeToDate(todayStr, win.startTime);
        const endDateTime = combineDateAndTimeToDate(todayStr, win.endTime);

        // Check if explicit schedule already exists
        const existingSched = await tx.waterSchedule.findFirst({
          where: {
            OR: [
              { ruleId: rule.id, scheduledDate: todayDateObj },
              { wardId: ward.id, scheduledDate: todayDateObj, startTime: startDateTime },
            ],
          },
        });

        if (!existingSched) {
          const newSched = await tx.waterSchedule.create({
            data: {
              wardId: ward.id,
              ruleId: rule.id,
              scheduledDate: todayDateObj,
              startTime: startDateTime,
              endTime: endDateTime,
              status: "SCHEDULED",
              createdBy: createdByUserId,
            },
          });

          await tx.waterDispatch.create({
            data: {
              scheduleId: newSched.id,
              dispatchStatus: "PENDING",
              remarks: win.remarks ?? input.remarks ?? null,
              plumberId: win.plumberId ?? null,
            },
          });

          const fullSched = await tx.waterSchedule.findUniqueOrThrow({
            where: { id: newSched.id },
            include: {
              ward: true,
              dispatches: {
                include: { plumber: true },
                orderBy: { createdAt: "desc" },
              },
              changeHistory: { orderBy: { changedAt: "desc" } },
            },
          });

          createdOccurrences.push(formatScheduleResponse(fullSched));
        }
      }
    }
  });

  // If no occurrence was materialized for today, synthesize representation for display
  const primaryOccurrence = createdOccurrences[0] || {
    id: `rule_preview_${ward.id}`,
    wardId: ward.id,
    wardName: ward.name,
    wardNumber: ward.wardNumber,
    scheduledDate: startDateStr,
    startTime: windows[0]!.startTime,
    endTime: windows[0]!.endTime,
    duration: "Planned window",
    status: "SCHEDULED",
    isCancelled: false,
    isRescheduled: false,
    dispatch: {
      id: null,
      dispatchStatus: "PENDING",
      statusLabel: "Awaiting field confirmation",
      plumber: null,
    },
  };

  // A schedule is a field task. Persist an alert for every plumber selected by
  // the engineer, even when the first occurrence is in the future.
  const selectedPlumberIds = [...new Set(windows.map((window) => window.plumberId).filter(Boolean))] as string[];
  await prisma.notification.createMany({
    data: selectedPlumberIds.map((userId) => ({
      userId,
      referenceId: primaryOccurrence.id,
      title: "Water Dispatch Assigned",
      message: `You have been assigned a water dispatch for ${ward.name} starting ${startDateStr}.`,
      type: "SCHEDULE_UPDATE",
    })),
  });
  await Promise.all(selectedPlumberIds.map((userId) => sendPushNotificationToUser(
    userId,
    "Water Dispatch Assigned",
    `You have been assigned a water dispatch for ${ward.name} starting ${startDateStr}.`,
    { route: "/(employee)" }
  )));

  // Broadcast real-time update
  emitRealTimeEvent("waterSchedule:created", primaryOccurrence, ward.id);

  return primaryOccurrence;
}

/**
 * Service: List water supply schedules
 * Returns date-specific schedule occurrences. When a date is queried, combines
 * active recurring rules with date-specific overrides/cancellations.
 */
export async function listWaterSchedulesService(filters: {
  wardId?: string | undefined;
  wardNumber?: number | undefined;
  date?: string | undefined;
  status?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
}) {
  const targetDateStr = filters.date || (filters.startDate ? undefined : getIsoDateString());

  // 1. If a specific single date is queried (default or explicit)
  if (targetDateStr) {
    const targetDateObj = parseIsoDate(targetDateStr);
    const dayOfWeek = targetDateObj.getDay();

    const wardWhere: any = { isActive: true };
    if (filters.wardId) wardWhere.id = filters.wardId;
    if (filters.wardNumber) wardWhere.wardNumber = filters.wardNumber;

    // A. Explicit occurrences on this date
    const explicitSchedules = await prisma.waterSchedule.findMany({
      where: {
        scheduledDate: targetDateObj,
        ...(filters.wardId ? { wardId: filters.wardId } : {}),
        ...(filters.wardNumber ? { ward: { wardNumber: filters.wardNumber } } : {}),
      },
      include: {
        ward: true,
        dispatches: {
          include: { plumber: true },
          orderBy: { createdAt: "desc" },
        },
        changeHistory: { orderBy: { changedAt: "desc" } },
      },
      orderBy: { startTime: "asc" },
    });

    // B. Active recurring rules for this date's day of week
    const activeRules = await prisma.waterScheduleRule.findMany({
      where: {
        isActive: true,
        effectiveStartDate: { lte: targetDateObj },
        OR: [
          { effectiveEndDate: null },
          { effectiveEndDate: { gte: targetDateObj } },
        ],
        daysOfWeek: { has: dayOfWeek },
        ward: wardWhere,
      },
      include: {
        ward: true,
        assignedPlumber: {
          select: { id: true, fullname: true, email: true },
        },
      },
    });

    const isTargetToday = targetDateStr === getIsoDateString();
    const finalOccurrences: any[] = [];
    const matchedRuleIds = new Set<string>();

    for (const explicit of explicitSchedules) {
      if (explicit.ruleId) matchedRuleIds.add(explicit.ruleId);
      finalOccurrences.push(formatScheduleResponse(explicit));
    }

    // Materialize or synthesize un-materialized rule occurrences
    for (const rule of activeRules) {
      if (matchedRuleIds.has(rule.id)) continue;

      const startDateTime = combineDateAndTimeToDate(targetDateStr, rule.startTime);
      const endDateTime = combineDateAndTimeToDate(targetDateStr, rule.endTime);

      const existingMatch = explicitSchedules.find(
        (e) =>
          e.ruleId === rule.id ||
          (e.wardId === rule.wardId &&
            new Date(e.startTime).getTime() === startDateTime.getTime())
      );
      if (existingMatch) continue;

      if (isTargetToday) {
        // Materialize today's occurrence so dispatch task exists
        const materialized = await prisma.$transaction(async (tx) => {
          const newSched = await tx.waterSchedule.create({
            data: {
              wardId: rule.wardId,
              ruleId: rule.id,
              scheduledDate: targetDateObj,
              startTime: startDateTime,
              endTime: endDateTime,
              status: "SCHEDULED",
              createdBy: rule.createdBy,
            },
          });

          await tx.waterDispatch.create({
            data: {
              scheduleId: newSched.id,
              dispatchStatus: "PENDING",
              remarks: rule.remarks,
              plumberId: rule.assignedPlumberId,
            },
          });

          return tx.waterSchedule.findUniqueOrThrow({
            where: { id: newSched.id },
            include: {
              ward: true,
              dispatches: {
                include: { plumber: true },
                orderBy: { createdAt: "desc" },
              },
              changeHistory: { orderBy: { changedAt: "desc" } },
            },
          });
        });

        finalOccurrences.push(formatScheduleResponse(materialized));
      } else {
        // Return virtual future occurrence
        finalOccurrences.push(
          formatScheduleResponse({
            id: `virt_${rule.id}_${targetDateStr}`,
            ruleId: rule.id,
            wardId: rule.wardId,
            ward: rule.ward,
            scheduledDate: targetDateObj,
            startTime: startDateTime,
            endTime: endDateTime,
            status: "SCHEDULED",
            isOverride: false,
            overrideReason: null,
            assignedPlumber: rule.assignedPlumber,
            dispatches: [
              {
                id: null,
                dispatchStatus: "PENDING",
                statusLabel: "Awaiting field confirmation",
                startedAt: null,
                completedAt: null,
                remarks: rule.remarks,
                plumber: rule.assignedPlumber,
              },
            ],
            changeHistory: [],
            createdAt: rule.createdAt,
            updatedAt: rule.updatedAt,
          })
        );
      }
    }

    // Apply status filter if provided
    let result = finalOccurrences;
    if (filters.status && filters.status !== "All") {
      result = result.filter((s) => s.status === filters.status);
    }

    // Sort by startTime
    result.sort((a, b) => new Date(a.startTimeRaw).getTime() - new Date(b.startTimeRaw).getTime());
    return result;
  }

  // 2. Date-range query (if startDate & endDate provided)
  const rangeWhere: any = {};
  if (filters.wardId) rangeWhere.wardId = filters.wardId;
  if (filters.wardNumber) rangeWhere.ward = { wardNumber: filters.wardNumber };

  if (filters.startDate && filters.endDate) {
    rangeWhere.scheduledDate = {
      gte: parseIsoDate(filters.startDate),
      lte: parseIsoDate(filters.endDate),
    };
  }

  if (filters.status && filters.status !== "All") {
    rangeWhere.status = filters.status;
  }

  const schedules = await prisma.waterSchedule.findMany({
    where: rangeWhere,
    include: {
      ward: true,
      dispatches: {
        include: { plumber: true },
        orderBy: { createdAt: "desc" },
      },
      changeHistory: { orderBy: { changedAt: "desc" } },
    },
    orderBy: [{ scheduledDate: "asc" }, { startTime: "asc" }],
  });

  return schedules.map(formatScheduleResponse);
}

/**
 * Service: Calendar Overview for Date Navigation
 * Returns an array of dates indicating whether schedules exist and whether there are disruptions.
 */
export async function getCalendarOverviewService(filters: {
  wardId?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
}) {
  const startStr = filters.startDate || getIsoDateString();
  const startObj = parseIsoDate(startStr);
  const endObj = filters.endDate ? parseIsoDate(filters.endDate) : new Date(startObj.getTime() + 14 * 24 * 60 * 60 * 1000);

  // Active rules for ward
  const rules = await prisma.waterScheduleRule.findMany({
    where: {
      isActive: true,
      effectiveStartDate: { lte: endObj },
      OR: [{ effectiveEndDate: null }, { effectiveEndDate: { gte: startObj } }],
      ...(filters.wardId ? { wardId: filters.wardId } : {}),
    },
  });

  // Explicit overrides/schedules
  const explicitSchedules = await prisma.waterSchedule.findMany({
    where: {
      scheduledDate: { gte: startObj, lte: endObj },
      ...(filters.wardId ? { wardId: filters.wardId } : {}),
    },
    select: {
      scheduledDate: true,
      status: true,
      isOverride: true,
    },
  });

  const calendarDays: Array<{
    dateKey: string;
    dayLabel: string;
    dateDisplay: string;
    hasSchedule: boolean;
    windowCount: number;
    hasDisruption: boolean;
  }> = [];

  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

  const cur = new Date(startObj);
  while (cur <= endObj) {
    const curStr = getIsoDateString(cur);
    const dayOfWeek = cur.getDay();

    // Check rules matching day of week
    const matchingRules = rules.filter(
      (r) =>
        r.effectiveStartDate <= cur &&
        (!r.effectiveEndDate || r.effectiveEndDate >= cur) &&
        r.daysOfWeek.includes(dayOfWeek)
    );

    const explicitForDay = explicitSchedules.filter(
      (s) => getIsoDateString(new Date(s.scheduledDate)) === curStr
    );

    const hasCancelled = explicitForDay.some((s) => s.status === "CANCELLED");
    const hasOverride = explicitForDay.some((s) => s.isOverride);
    const totalCount = Math.max(matchingRules.length, explicitForDay.length);

    calendarDays.push({
      dateKey: curStr,
      dayLabel: dayNames[dayOfWeek] ?? "",
      dateDisplay: `${cur.toLocaleDateString("en-US", { month: "short" })} ${cur.getDate()}`,
      hasSchedule: totalCount > 0,
      windowCount: totalCount,
      hasDisruption: hasCancelled || hasOverride,
    });

    cur.setDate(cur.getDate() + 1);
  }

  return calendarDays;
}

/**
 * Service: Get single schedule by ID
 */
export async function getWaterScheduleByIdService(scheduleId: string) {
  if (scheduleId.startsWith("virt_")) {
    const parts = scheduleId.split("_");
    const ruleId = parts[1] ?? "";
    const dateStr = parts[2] || getIsoDateString();

    const rule = await prisma.waterScheduleRule.findUnique({
      where: { id: ruleId },
      include: {
        ward: true,
        assignedPlumber: { select: { id: true, fullname: true, email: true } },
      },
    });

    if (!rule) {
      throw new ApiError(404, "Water supply schedule rule not found");
    }

    const startDateTime = combineDateAndTimeToDate(dateStr, rule.startTime);
    const endDateTime = combineDateAndTimeToDate(dateStr, rule.endTime);

    return formatScheduleResponse({
      id: scheduleId,
      ruleId: rule.id,
      wardId: rule.wardId,
      ward: rule.ward,
      scheduledDate: parseIsoDate(dateStr),
      startTime: startDateTime,
      endTime: endDateTime,
      status: "SCHEDULED",
      isOverride: false,
      overrideReason: null,
      dispatches: [
        {
          id: null,
          dispatchStatus: "PENDING",
          statusLabel: "Awaiting field confirmation",
          startedAt: null,
          completedAt: null,
          remarks: rule.remarks,
          plumber: rule.assignedPlumber,
        },
      ],
      changeHistory: [],
      createdAt: rule.createdAt,
      updatedAt: rule.updatedAt,
    });
  }

  const schedule = await prisma.waterSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      ward: true,
      dispatches: {
        include: { plumber: true },
        orderBy: { createdAt: "desc" },
      },
      changeHistory: {
        include: { changer: true },
        orderBy: { changedAt: "desc" },
      },
      creator: {
        select: { id: true, fullname: true, email: true },
      },
    },
  });

  if (!schedule) {
    throw new ApiError(404, "Water supply schedule not found");
  }

  return formatScheduleResponse(schedule);
}

/**
 * Service: Reschedule a water supply schedule (Engineer only)
 * Reschedules a date-specific occurrence without changing unrelated dates.
 */
export async function rescheduleWaterScheduleService(
  scheduleId: string,
  input: RescheduleScheduleInput,
  changedByUserId: string
) {
  let scheduleRecord: any;

  if (scheduleId.startsWith("virt_")) {
    // Materialize virtual schedule into explicit override
    const parts = scheduleId.split("_");
    const ruleId = parts[1] ?? "";
    const originalDateStr = parts[2] || getIsoDateString();

    const rule = await prisma.waterScheduleRule.findUniqueOrThrow({
      where: { id: ruleId },
      include: { ward: true },
    });

    const targetDateStr = input.newDate || originalDateStr;
    const newStart = combineDateAndTimeToDate(targetDateStr, input.newStartTime);
    const newEnd = combineDateAndTimeToDate(targetDateStr, input.newEndTime);

    if (newEnd.getTime() <= newStart.getTime()) {
      throw new ApiError(400, "Revised end time must be later than start time");
    }

    scheduleRecord = await prisma.$transaction(async (tx) => {
      const created = await tx.waterSchedule.create({
        data: {
          wardId: rule.wardId,
          ruleId: rule.id,
          scheduledDate: parseIsoDate(targetDateStr),
          startTime: newStart,
          endTime: newEnd,
          status: "SCHEDULED",
          isOverride: true,
          overrideReason: input.reason,
          createdBy: changedByUserId,
        },
      });

      await tx.scheduleChangeHistory.create({
        data: {
          scheduleId: created.id,
          oldStartTime: combineDateAndTimeToDate(targetDateStr, rule.startTime),
          oldEndTime: combineDateAndTimeToDate(targetDateStr, rule.endTime),
          newStartTime: newStart,
          newEndTime: newEnd,
          reason: input.reason,
          changedBy: changedByUserId,
        },
      });

      await tx.waterDispatch.create({
        data: {
          scheduleId: created.id,
          dispatchStatus: "PENDING",
          remarks: rule.remarks,
          plumberId: rule.assignedPlumberId,
        },
      });

      return tx.waterSchedule.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          ward: true,
          dispatches: { include: { plumber: true }, orderBy: { createdAt: "desc" } },
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      });
    });
  } else {
    // Existing explicit schedule
    const schedule = await prisma.waterSchedule.findUnique({
      where: { id: scheduleId },
      include: { ward: true },
    });

    if (!schedule) {
      throw new ApiError(404, "Water schedule not found");
    }

    if (schedule.status === "CANCELLED") {
      throw new ApiError(400, "Cannot reschedule a cancelled water schedule");
    }

    const effectiveDate = input.newDate
      ? input.newDate
      : getIsoDateString(new Date(schedule.scheduledDate));

    const newStart = combineDateAndTimeToDate(effectiveDate, input.newStartTime);
    const newEnd = combineDateAndTimeToDate(effectiveDate, input.newEndTime);

    if (newEnd.getTime() <= newStart.getTime()) {
      throw new ApiError(400, "Revised end time must be later than start time");
    }

    scheduleRecord = await prisma.$transaction(async (tx) => {
      await tx.scheduleChangeHistory.create({
        data: {
          scheduleId: schedule.id,
          oldStartTime: schedule.startTime,
          oldEndTime: schedule.endTime,
          newStartTime: newStart,
          newEndTime: newEnd,
          reason: input.reason,
          changedBy: changedByUserId,
        },
      });

      return tx.waterSchedule.update({
        where: { id: schedule.id },
        data: {
          scheduledDate: parseIsoDate(effectiveDate),
          startTime: newStart,
          endTime: newEnd,
          isOverride: true,
          overrideReason: input.reason,
        },
        include: {
          ward: true,
          dispatches: { include: { plumber: true }, orderBy: { createdAt: "desc" } },
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      });
    });
  }

  const formatted = formatScheduleResponse(scheduleRecord);
  emitRealTimeEvent("waterSchedule:updated", formatted, scheduleRecord.wardId);
  return formatted;
}

/**
 * Service: Cancel a water supply schedule (Engineer only)
 * Cancels a date-specific occurrence with reason.
 */
export async function cancelWaterScheduleService(
  scheduleId: string,
  input: CancelScheduleInput,
  cancelledByUserId: string
) {
  let scheduleRecord: any;

  if (scheduleId.startsWith("virt_")) {
    const parts = scheduleId.split("_");
    const ruleId = parts[1] ?? "";
    const dateStr = parts[2] || getIsoDateString();

    const rule = await prisma.waterScheduleRule.findUniqueOrThrow({
      where: { id: ruleId },
      include: { ward: true },
    });

    const startDateTime = combineDateAndTimeToDate(dateStr, rule.startTime);
    const endDateTime = combineDateAndTimeToDate(dateStr, rule.endTime);

    scheduleRecord = await prisma.$transaction(async (tx) => {
      const created = await tx.waterSchedule.create({
        data: {
          wardId: rule.wardId,
          ruleId: rule.id,
          scheduledDate: parseIsoDate(dateStr),
          startTime: startDateTime,
          endTime: endDateTime,
          status: "CANCELLED",
          isOverride: true,
          overrideReason: input.reason ?? "Cancelled by Engineer",
          createdBy: cancelledByUserId,
        },
      });

      if (input.reason) {
        await tx.scheduleChangeHistory.create({
          data: {
            scheduleId: created.id,
            reason: `CANCELLED: ${input.reason}`,
            changedBy: cancelledByUserId,
          },
        });
      }

      await tx.waterDispatch.create({
        data: {
          scheduleId: created.id,
          dispatchStatus: "CANCELLED",
          remarks: input.reason ?? "Cancelled by Engineer",
          plumberId: rule.assignedPlumberId,
        },
      });

      return tx.waterSchedule.findUniqueOrThrow({
        where: { id: created.id },
        include: {
          ward: true,
          dispatches: { include: { plumber: true }, orderBy: { createdAt: "desc" } },
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      });
    });
  } else {
    const schedule = await prisma.waterSchedule.findUnique({
      where: { id: scheduleId },
      include: {
        dispatches: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!schedule) {
      throw new ApiError(404, "Water schedule not found");
    }

    if (schedule.status === "CANCELLED") {
      throw new ApiError(400, "This water schedule is already cancelled");
    }

    const latestDispatch = schedule.dispatches[0];
    if (latestDispatch && latestDispatch.dispatchStatus === "COMPLETED") {
      throw new ApiError(
        400,
        "Cannot cancel schedule because field dispatch has already been confirmed as completed by the Plumber"
      );
    }

    scheduleRecord = await prisma.$transaction(async (tx) => {
      if (input.reason) {
        await tx.scheduleChangeHistory.create({
          data: {
            scheduleId: schedule.id,
            reason: `CANCELLED: ${input.reason}`,
            changedBy: cancelledByUserId,
          },
        });
      }

      if (latestDispatch && latestDispatch.dispatchStatus === "PENDING") {
        await tx.waterDispatch.update({
          where: { id: latestDispatch.id },
          data: { dispatchStatus: "CANCELLED" },
        });
      }

      return tx.waterSchedule.update({
        where: { id: schedule.id },
        data: {
          status: "CANCELLED",
          isOverride: true,
          overrideReason: input.reason ?? "Cancelled by Engineer",
        },
        include: {
          ward: true,
          dispatches: { include: { plumber: true }, orderBy: { createdAt: "desc" } },
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      });
    });
  }

  const formatted = formatScheduleResponse(scheduleRecord);
  emitRealTimeEvent("waterSchedule:cancelled", formatted, scheduleRecord.wardId);
  return formatted;
}

/**
 * Service: Reassign the plumber on a recurring schedule rule or active schedule (Engineer only)
 * Updates the rule/schedule + all PENDING dispatches tied to that rule/schedule.
 * DISPATCHED/COMPLETED dispatches are not touched (field work already underway).
 */
export async function reassignRulePlumberService(
  ruleOrScheduleId: string,
  newPlumberId: string,
  changedByUserId: string
) {
  let rule = await prisma.waterScheduleRule.findUnique({
    where: { id: ruleOrScheduleId },
    include: { ward: true },
  });

  let schedule = null;
  if (!rule) {
    schedule = await prisma.waterSchedule.findUnique({
      where: { id: ruleOrScheduleId },
      include: { ward: true, dispatches: true },
    });
    if (schedule?.ruleId) {
      rule = await prisma.waterScheduleRule.findUnique({
        where: { id: schedule.ruleId },
        include: { ward: true },
      });
    }
  }

  if (!rule && !schedule) {
    throw new ApiError(404, "Active schedule rule or water schedule not found");
  }

  const plumber = await prisma.user.findUnique({
    where: { id: newPlumberId },
    include: { role: true },
  });
  if (!plumber || plumber.role?.name !== "PLUMBER") {
    throw new ApiError(400, "Selected user does not have the PLUMBER role");
  }

  const wardId = rule?.wardId || schedule?.wardId!;
  const wardName = rule?.ward?.name || schedule?.ward?.name || "Assigned Ward";

  // Update rule + pending dispatches atomically
  await prisma.$transaction(async (tx) => {
    if (rule) {
      await tx.waterScheduleRule.update({
        where: { id: rule.id },
        data: { assignedPlumberId: newPlumberId, updatedAt: new Date() },
      });

      // Update only PENDING dispatches linked to this rule's schedules
      await tx.waterDispatch.updateMany({
        where: {
          dispatchStatus: "PENDING",
          schedule: { ruleId: rule.id },
        },
        data: { plumberId: newPlumberId },
      });
    }

    if (schedule) {
      await tx.waterDispatch.updateMany({
        where: {
          dispatchStatus: "PENDING",
          scheduleId: schedule.id,
        },
        data: { plumberId: newPlumberId },
      });
    }
  });

  await prisma.notification.create({
    data: {
      userId: newPlumberId,
      referenceId: schedule?.id ?? rule?.id ?? null,
      title: "Water Dispatch Assigned",
      message: `You have been assigned a water dispatch for ${wardName}.`,
      type: "SCHEDULE_UPDATE",
    },
  });
  await sendPushNotificationToUser(
    newPlumberId,
    "Water Dispatch Assigned",
    `You have been assigned a water dispatch for ${wardName}.`,
    { route: "/(employee)" }
  );

  const result = {
    ruleId: rule?.id ?? null,
    scheduleId: schedule?.id ?? null,
    wardId,
    wardName,
    assignedPlumber: {
      id: plumber.id,
      fullname: plumber.fullname,
    },
  };

  emitRealTimeEvent("waterSchedule:updated", result, wardId);
  emitRealTimeEvent("waterDispatch:updated", result, wardId);
  return result;
}

/**
 * Service: List all 15 municipal wards
 */
export async function listMunicipalWardsService() {
  const wards = await prisma.ward.findMany({
    where: { isActive: true },
    orderBy: { wardNumber: "asc" },
  });

  return wards.map((w) => ({
    id: w.id,
    number: w.wardNumber,
    wardNumber: w.wardNumber,
    name: w.name,
    description: w.description,
    sectorName: w.description?.split(" - ")[1] ?? w.name,
    fullName: w.description ?? `${w.name} - Municipal Sector`,
  }));
}
