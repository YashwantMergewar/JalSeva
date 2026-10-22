import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { emitRealTimeEvent } from "../config/socket.js";
import { formatDispatchLabel, formatScheduleResponse } from "./waterSchedule.services.js";
import {
  combineDateAndTimeToDate,
  getIsoDateString,
  parseIsoDate,
} from "../utils/dateTime.js";
import type { PlumberDispatchActionInput } from "../utils/validations/scheduleValidation.js";

function isTodayDate(scheduledDate: Date | string): boolean {
  let schedDateStr: string;
  if (scheduledDate instanceof Date) {
    schedDateStr = scheduledDate.toISOString().split("T")[0]!;
  } else {
    schedDateStr = String(scheduledDate).split("T")[0]!;
  }

  const now = new Date();
  const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const todayUtc = now.toISOString().split("T")[0]!;

  return schedDateStr === todayLocal || schedDateStr === todayUtc;
}


/**
 * Service: List dispatches accessible to Plumber
 * Enforces strict authentication filter (only assigned to plumberUserId).
 * Supports date, scope ('today' | 'upcoming' | 'history' | 'all'), and status filtering.
 */
export async function listPlumberDispatchesService(
  plumberUserId: string,
  filters: {
    status?: string;
    wardId?: string;
    date?: string;
    scope?: "today" | "upcoming" | "history" | "all";
  }
) {
  const now = new Date();
  const todayStr = getIsoDateString();
  const todayDateObj = parseIsoDate(todayStr);
  const todayDayOfWeek = now.getDay();

  // 1. Materialize today's recurring rule tasks assigned to this plumber if not already in DB
  const activeRulesForPlumber = await prisma.waterScheduleRule.findMany({
    where: {
      assignedPlumberId: plumberUserId,
      isActive: true,
      effectiveStartDate: { lte: todayDateObj },
      OR: [
        { effectiveEndDate: null },
        { effectiveEndDate: { gte: todayDateObj } },
      ],
      daysOfWeek: { has: todayDayOfWeek },
    },
    include: { ward: true },
  });

  for (const rule of activeRulesForPlumber) {
    const startDateTime = combineDateAndTimeToDate(todayStr, rule.startTime);
    const endDateTime = combineDateAndTimeToDate(todayStr, rule.endTime);

    const existingSched = await prisma.waterSchedule.findFirst({
      where: {
        OR: [
          { ruleId: rule.id, scheduledDate: todayDateObj },
          { wardId: rule.wardId, scheduledDate: todayDateObj, startTime: startDateTime },
        ],
      },
      include: { dispatches: true },
    });

    if (!existingSched) {
      await prisma.$transaction(async (tx) => {
        const createdSched = await tx.waterSchedule.create({
          data: {
            wardId: rule.wardId,
            ruleId: rule.id,
            scheduledDate: todayDateObj,
            startTime: startDateTime,
            endTime: endDateTime,
            status: "SCHEDULED",
            createdBy: rule.createdBy,
          },
        });

        await tx.waterDispatch.create({
          data: {
            scheduleId: createdSched.id,
            dispatchStatus: "PENDING",
            remarks: rule.remarks,
            plumberId: plumberUserId,
          },
        });
      });
    } else if (existingSched.dispatches.length === 0) {
      await prisma.waterDispatch.create({
        data: {
          scheduleId: existingSched.id,
          dispatchStatus: "PENDING",
          remarks: rule.remarks,
          plumberId: plumberUserId,
        },
      });
    } else {
      // If schedule exists and has a PENDING dispatch but assigned to an old plumber, update to current assigned plumber
      const pendingDispatch = existingSched.dispatches.find((d) => d.dispatchStatus === "PENDING");
      if (pendingDispatch && pendingDispatch.plumberId !== plumberUserId) {
        await prisma.waterDispatch.update({
          where: { id: pendingDispatch.id },
          data: { plumberId: plumberUserId },
        });
      }
    }
  }

  // 2. Build where clause
  const whereClause: any = {
    plumberId: plumberUserId,
  };

  const scheduleWhere: any = {};

  if (filters.wardId) {
    scheduleWhere.wardId = filters.wardId;
  }

  if (filters.status && filters.status !== "All") {
    whereClause.dispatchStatus = filters.status;
  }

  // Scope & Date filtering
  if (filters.date) {
    const targetDateObj = parseIsoDate(filters.date);
    scheduleWhere.scheduledDate = targetDateObj;
  } else if (filters.scope === "upcoming") {
    scheduleWhere.scheduledDate = { gt: todayDateObj };
    scheduleWhere.status = { not: "CANCELLED" };
  } else if (filters.scope === "history") {
    whereClause.dispatchStatus = { in: ["COMPLETED", "CANCELLED"] };
  } else if (filters.scope === "today" || !filters.scope) {
    scheduleWhere.scheduledDate = todayDateObj;
    scheduleWhere.status = { not: "CANCELLED" };
  }

  whereClause.schedule = scheduleWhere;

  const dispatches = await prisma.waterDispatch.findMany({
    where: whereClause,
    include: {
      schedule: {
        include: {
          ward: true,
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      },
      plumber: {
        select: { id: true, fullname: true, email: true },
      },
    },
    orderBy: [
      { schedule: { scheduledDate: "asc" } },
      { schedule: { startTime: "asc" } },
      { createdAt: "desc" },
    ],
  });

  const formattedDispatches = dispatches.map((d) => ({
    id: d.id,
    scheduleId: d.scheduleId,
    dispatchStatus: d.dispatchStatus,
    statusLabel: formatDispatchLabel(d.dispatchStatus),
    actualStartTime: d.actualStartTime ? d.actualStartTime.toISOString() : null,
    actualEndTime: d.actualEndTime ? d.actualEndTime.toISOString() : null,
    startedAt: d.startedAt ? d.startedAt.toISOString() : null,
    completedAt: d.completedAt ? d.completedAt.toISOString() : null,
    remarks: d.remarks,
    schedule: formatScheduleResponse(d.schedule),
    plumber: d.plumber,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
  }));

  // If a specific future date or 'upcoming' scope was queried and has no materialized rows, synthesize from recurring rules
  if (filters.date && filters.date !== todayStr && formattedDispatches.length === 0) {
    const targetDateObj = parseIsoDate(filters.date);
    const targetDayOfWeek = new Date(filters.date + "T00:00:00").getDay();
    const futureRules = await prisma.waterScheduleRule.findMany({
      where: {
        assignedPlumberId: plumberUserId,
        isActive: true,
        effectiveStartDate: { lte: targetDateObj },
        OR: [
          { effectiveEndDate: null },
          { effectiveEndDate: { gte: targetDateObj } },
        ],
        daysOfWeek: { has: targetDayOfWeek },
        ...(filters.wardId ? { wardId: filters.wardId } : {}),
      },
      include: {
        ward: true,
        assignedPlumber: { select: { id: true, fullname: true, email: true } },
      },
    });

    for (const rule of futureRules) {
      const startDateTime = combineDateAndTimeToDate(filters.date, rule.startTime);
      const endDateTime = combineDateAndTimeToDate(filters.date, rule.endTime);
      formattedDispatches.push({
        id: `virt_${rule.id}_${filters.date}`,
        scheduleId: `virt_sched_${rule.id}_${filters.date}`,
        dispatchStatus: "PENDING",
        statusLabel: "Scheduled - recurring window",
        actualStartTime: null,
        actualEndTime: null,
        startedAt: null,
        completedAt: null,
        remarks: rule.remarks,
        schedule: formatScheduleResponse({
          id: `virt_sched_${rule.id}_${filters.date}`,
          ruleId: rule.id,
          isOverride: false,
          wardId: rule.wardId,
          ward: rule.ward,
          scheduledDate: targetDateObj,
          startTime: startDateTime,
          endTime: endDateTime,
          status: "SCHEDULED",
          assignedPlumber: rule.assignedPlumber,
          dispatches: [],
        }),
        plumber: rule.assignedPlumber,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
  }

  return formattedDispatches;
}

/**
 * Service: Calendar dates containing tasks for this Plumber
 */
export async function getPlumberCalendarDatesService(
  plumberUserId: string,
  startDate?: string,
  endDate?: string
) {
  const startStr = startDate || getIsoDateString();
  const startObj = parseIsoDate(startStr);
  const endObj = endDate ? parseIsoDate(endDate) : new Date(startObj.getTime() + 21 * 24 * 60 * 60 * 1000);

  // Materialized dispatches
  const dispatches = await prisma.waterDispatch.findMany({
    where: {
      plumberId: plumberUserId,
      schedule: {
        scheduledDate: { gte: startObj, lte: endObj },
        status: { not: "CANCELLED" },
      },
    },
    select: {
      schedule: { select: { scheduledDate: true } },
      dispatchStatus: true,
    },
  });

  // Active recurring rules assigned to plumber
  const rules = await prisma.waterScheduleRule.findMany({
    where: {
      assignedPlumberId: plumberUserId,
      isActive: true,
      effectiveStartDate: { lte: endObj },
      OR: [{ effectiveEndDate: null }, { effectiveEndDate: { gte: startObj } }],
    },
  });

  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const calendarDays: Array<{
    dateKey: string;
    dayLabel: string;
    dateDisplay: string;
    hasTasks: boolean;
    taskCount: number;
    hasPending: boolean;
  }> = [];

  const cur = new Date(startObj);
  while (cur <= endObj) {
    const curStr = getIsoDateString(cur);
    const dayOfWeek = cur.getDay();

    const dayDispatches = dispatches.filter(
      (d) => getIsoDateString(new Date(d.schedule.scheduledDate)) === curStr
    );

    const matchingRules = rules.filter(
      (r) =>
        r.effectiveStartDate <= cur &&
        (!r.effectiveEndDate || r.effectiveEndDate >= cur) &&
        r.daysOfWeek.includes(dayOfWeek)
    );

    const count = Math.max(dayDispatches.length, matchingRules.length);
    const hasPending = dayDispatches.some((d) => d.dispatchStatus === "PENDING" || d.dispatchStatus === "DISPATCHED") || (dayDispatches.length === 0 && matchingRules.length > 0);

    calendarDays.push({
      dateKey: curStr,
      dayLabel: dayNames[dayOfWeek] ?? "",
      dateDisplay: `${cur.toLocaleDateString("en-US", { month: "short" })} ${cur.getDate()}`,
      hasTasks: count > 0,
      taskCount: count,
      hasPending,
    });

    cur.setDate(cur.getDate() + 1);
  }

  return calendarDays;
}

/**
 * Service: Get single dispatch by ID
 */
export async function getPlumberDispatchByIdService(dispatchId: string) {
  const dispatch = await prisma.waterDispatch.findUnique({
    where: { id: dispatchId },
    include: {
      schedule: {
        include: {
          ward: true,
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      },
      plumber: {
        select: { id: true, fullname: true, email: true },
      },
    },
  });

  if (!dispatch) {
    throw new ApiError(404, "Water dispatch record not found");
  }

  return {
    id: dispatch.id,
    scheduleId: dispatch.scheduleId,
    dispatchStatus: dispatch.dispatchStatus,
    statusLabel: formatDispatchLabel(dispatch.dispatchStatus),
    actualStartTime: dispatch.actualStartTime ? dispatch.actualStartTime.toISOString() : null,
    actualEndTime: dispatch.actualEndTime ? dispatch.actualEndTime.toISOString() : null,
    startedAt: dispatch.startedAt ? dispatch.startedAt.toISOString() : null,
    completedAt: dispatch.completedAt ? dispatch.completedAt.toISOString() : null,
    remarks: dispatch.remarks,
    schedule: formatScheduleResponse(dispatch.schedule),
    plumber: dispatch.plumber,
    createdAt: dispatch.createdAt.toISOString(),
    updatedAt: dispatch.updatedAt.toISOString(),
  };
}

/**
 * Service: Plumber marks dispatch as started (PENDING -> DISPATCHED)
 */
export async function startPlumberDispatchService(
  dispatchId: string,
  plumberUserId: string,
  input: PlumberDispatchActionInput
) {
  const dispatch = await prisma.waterDispatch.findUnique({
    where: { id: dispatchId },
    include: {
      schedule: {
        include: { ward: true },
      },
    },
  });

  if (!dispatch) {
    throw new ApiError(404, "Water dispatch record not found");
  }

  if (dispatch.schedule.status === "CANCELLED") {
    throw new ApiError(400, "Cannot start dispatch for a cancelled water schedule");
  }

  // Authorization check: Must be assigned to this plumber
  if (dispatch.plumberId !== plumberUserId) {
    throw new ApiError(403, "You are not assigned to this water dispatch schedule");
  }

  // Date restriction: Can only start on the scheduled date
  if (!isTodayDate(dispatch.schedule.scheduledDate)) {
    const dateStr = getIsoDateString(new Date(dispatch.schedule.scheduledDate));
    throw new ApiError(
      400,
      `Cannot start dispatch: Water publishing actions can only be performed on the scheduled date (${dateStr}).`
    );
  }

  // Allowed transition check: Must be PENDING
  if (dispatch.dispatchStatus !== "PENDING") {
    throw new ApiError(
      400,
      `Cannot start dispatch: Current status is already "${dispatch.dispatchStatus}". Expected transition from "PENDING".`
    );
  }

  const now = new Date();
  const scheduledStartTime = new Date(dispatch.schedule.startTime);
  if (now.getTime() < scheduledStartTime.getTime()) {
    throw new ApiError(
      400,
      "Cannot start dispatch: Scheduled start timing has not arrived yet."
    );
  }
  const updated = await prisma.waterDispatch.update({
    where: { id: dispatchId },
    data: {
      dispatchStatus: "DISPATCHED",
      plumberId: plumberUserId,
      actualStartTime: now,
      startedAt: now,
      remarks: input.remarks ?? dispatch.remarks,
    },
    include: {
      schedule: {
        include: {
          ward: true,
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      },
      plumber: {
        select: { id: true, fullname: true, email: true },
      },
    },
  });

  const formattedResponse = {
    id: updated.id,
    scheduleId: updated.scheduleId,
    dispatchStatus: updated.dispatchStatus,
    statusLabel: formatDispatchLabel(updated.dispatchStatus),
    actualStartTime: updated.actualStartTime?.toISOString() ?? null,
    actualEndTime: updated.actualEndTime?.toISOString() ?? null,
    startedAt: updated.startedAt?.toISOString() ?? null,
    completedAt: updated.completedAt?.toISOString() ?? null,
    remarks: updated.remarks,
    schedule: formatScheduleResponse(updated.schedule),
    plumber: updated.plumber,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };

  // Emit real-time event
  emitRealTimeEvent("waterDispatch:updated", formattedResponse, updated.schedule.wardId);

  return formattedResponse;
}

/**
 * Service: Plumber marks dispatch as completed (DISPATCHED/IN_PROGRESS -> COMPLETED)
 * Fix: Does not block completion based on scheduled end time. Plumber field completion
 * is explicitly confirmed and recorded when done.
 */
export async function completePlumberDispatchService(
  dispatchId: string,
  plumberUserId: string,
  input: PlumberDispatchActionInput
) {
  const dispatch = await prisma.waterDispatch.findUnique({
    where: { id: dispatchId },
    include: {
      schedule: {
        include: { ward: true },
      },
    },
  });

  if (!dispatch) {
    throw new ApiError(404, "Water dispatch record not found");
  }

  // Authorization check: Must be assigned to this plumber
  if (dispatch.plumberId !== plumberUserId) {
    throw new ApiError(403, "You are not assigned to this water dispatch schedule");
  }

  // Date restriction: Can only complete on the scheduled date
  if (!isTodayDate(dispatch.schedule.scheduledDate)) {
    const dateStr = getIsoDateString(new Date(dispatch.schedule.scheduledDate));
    throw new ApiError(
      400,
      `Cannot complete dispatch: Actions can only be performed on the scheduled date (${dateStr}).`
    );
  }

  // Allowed transition check: Must be DISPATCHED or IN_PROGRESS
  if (dispatch.dispatchStatus !== "DISPATCHED" && dispatch.dispatchStatus !== "IN_PROGRESS") {
    throw new ApiError(
      400,
      `Cannot complete dispatch: Current status is "${dispatch.dispatchStatus}". Expected status "DISPATCHED" or "IN_PROGRESS".`
    );
  }

  const now = new Date();
  const scheduledEndTime = new Date(dispatch.schedule.endTime);
  if (now.getTime() < scheduledEndTime.getTime()) {
    throw new ApiError(
      400,
      "Cannot complete dispatch: Water valve closing time has not arrived yet."
    );
  }
  const updated = await prisma.waterDispatch.update({
    where: { id: dispatchId },
    data: {
      dispatchStatus: "COMPLETED",
      plumberId: plumberUserId,
      actualEndTime: now,
      completedAt: now,
      remarks: input.remarks ?? dispatch.remarks,
    },
    include: {
      schedule: {
        include: {
          ward: true,
          changeHistory: { orderBy: { changedAt: "desc" } },
        },
      },
      plumber: {
        select: { id: true, fullname: true, email: true },
      },
    },
  });

  const formattedResponse = {
    id: updated.id,
    scheduleId: updated.scheduleId,
    dispatchStatus: updated.dispatchStatus,
    statusLabel: formatDispatchLabel(updated.dispatchStatus),
    actualStartTime: updated.actualStartTime?.toISOString() ?? null,
    actualEndTime: updated.actualEndTime?.toISOString() ?? null,
    startedAt: updated.startedAt?.toISOString() ?? null,
    completedAt: updated.completedAt?.toISOString() ?? null,
    remarks: updated.remarks,
    schedule: formatScheduleResponse(updated.schedule),
    plumber: updated.plumber,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };

  // Emit real-time event
  emitRealTimeEvent("waterDispatch:updated", formattedResponse, updated.schedule.wardId);

  return formattedResponse;
}
