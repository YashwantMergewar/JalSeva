import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import {
  combineDateAndTimeToDate,
  deriveScheduleStatus,
  formatTimeDisplay,
} from "../utils/dateTime.js";
import { emitRealTimeEvent } from "../config/socket.js";
import type {
  CreateScheduleInput,
  RescheduleScheduleInput,
  CancelScheduleInput,
} from "../utils/validations/scheduleValidation.js";

/**
 * Formats a schedule for API responses, computing dynamic ScheduleStatus
 * and human-readable time strings while keeping planned schedule and field dispatch separate.
 */
export function formatScheduleResponse(schedule: any) {
  const dynamicStatus = deriveScheduleStatus(
    schedule.status,
    schedule.startTime,
    schedule.endTime
  );

  const durationMinutes = Math.round(
    (new Date(schedule.endTime).getTime() - new Date(schedule.startTime).getTime()) / (1000 * 60)
  );
  const durationText =
    durationMinutes >= 60
      ? `${Math.floor(durationMinutes / 60)} hr${durationMinutes % 60 > 0 ? ` ${durationMinutes % 60} min` : ""}`
      : `${durationMinutes} min`;

  // Latest dispatch record
  const latestDispatch = Array.isArray(schedule.dispatches) && schedule.dispatches.length > 0
    ? schedule.dispatches[0]
    : null;

  // Change history
  const latestChange = Array.isArray(schedule.changeHistory) && schedule.changeHistory.length > 0
    ? schedule.changeHistory[0]
    : null;

  const dateStr = schedule.scheduledDate instanceof Date
    ? (schedule.scheduledDate.toISOString().split("T")[0] ?? "")
    : String(schedule.scheduledDate);

  return {
    id: schedule.id,
    wardId: schedule.wardId,
    wardNumber: schedule.ward?.wardNumber ?? null,
    wardName: schedule.ward?.name ?? `Ward ${schedule.wardNumber ?? ""}`,
    wardDescription: schedule.ward?.description ?? null,
    scheduledDate: dateStr,
    startTimeRaw: schedule.startTime.toISOString(),
    endTimeRaw: schedule.endTime.toISOString(),
    startTime: formatTimeDisplay(new Date(schedule.startTime)),
    endTime: formatTimeDisplay(new Date(schedule.endTime)),
    duration: durationText,
    durationMinutes,
    status: dynamicStatus, // Derived: SCHEDULED | ONGOING | COMPLETED | CANCELLED
    isCancelled: dynamicStatus === "CANCELLED",
    isRescheduled: !!latestChange,
    rescheduleReason: latestChange?.reason ?? null,
    originalStartTime: latestChange?.oldStartTime ? formatTimeDisplay(new Date(latestChange.oldStartTime)) : null,
    originalEndTime: latestChange?.oldEndTime ? formatTimeDisplay(new Date(latestChange.oldEndTime)) : null,
    dispatch: latestDispatch
      ? {
          id: latestDispatch.id,
          dispatchStatus: latestDispatch.dispatchStatus,
          statusLabel: formatDispatchLabel(latestDispatch.dispatchStatus),
          startedAt: latestDispatch.startedAt ? latestDispatch.startedAt.toISOString() : null,
          completedAt: latestDispatch.completedAt ? latestDispatch.completedAt.toISOString() : null,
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
          plumber: null,
        },
    createdAt: schedule.createdAt.toISOString(),
    updatedAt: schedule.updatedAt.toISOString(),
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
 * Service: Create a new water supply schedule (Engineer only)
 * Schedules for the selected date and following dates (default 7 days).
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
    // Fallback: check by wardNumber if numeric string provided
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

  // 2. Validate plumberId (mandatory association by engineer)
  if (!input.plumberId) {
    throw new ApiError(400, "Please select an assigned plumber for this ward schedule");
  }

  const plumberUser = await prisma.user.findUnique({
    where: { id: input.plumberId },
    include: { role: true },
  });
  if (!plumberUser || plumberUser.role?.name !== "PLUMBER") {
    throw new ApiError(400, "The selected plumber does not exist or does not have the PLUMBER role");
  }
  const assignedPlumberId = plumberUser.id;

  // 3. Parse base date and schedule for all following dates (repeatDays)
  const repeatDays = Math.max(1, Math.min(30, input.repeatDays ?? 7));
  const createdList: any[] = [];

  const baseParts = input.scheduledDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const baseYear = baseParts && baseParts[1] ? parseInt(baseParts[1], 10) : new Date().getFullYear();
  const baseMonth = baseParts && baseParts[2] ? parseInt(baseParts[2], 10) - 1 : new Date().getMonth();
  const baseDay = baseParts && baseParts[3] ? parseInt(baseParts[3], 10) : new Date().getDate();

  for (let offset = 0; offset < repeatDays; offset++) {
    const currentDayObj = new Date(baseYear, baseMonth, baseDay + offset);
    const dateStr = `${currentDayObj.getFullYear()}-${String(currentDayObj.getMonth() + 1).padStart(2, "0")}-${String(currentDayObj.getDate()).padStart(2, "0")}`;

    const startDate = combineDateAndTimeToDate(dateStr, input.startTime);
    const endDate = combineDateAndTimeToDate(dateStr, input.endTime);

    if (endDate.getTime() <= startDate.getTime()) {
      throw new ApiError(400, "End time must be later than start time");
    }

    const scheduledDateOnly = new Date(currentDayObj.getFullYear(), currentDayObj.getMonth(), currentDayObj.getDate());

    // Check for overlapping active schedules for this ward on this date
    const overlapping = await prisma.waterSchedule.findFirst({
      where: {
        wardId: ward.id,
        status: { not: "CANCELLED" },
        scheduledDate: scheduledDateOnly,
        OR: [
          { startTime: { lte: startDate }, endTime: { gt: startDate } },
          { startTime: { lt: endDate }, endTime: { gte: endDate } },
          { startTime: { gte: startDate }, endTime: { lte: endDate } },
        ],
      },
    });

    if (overlapping) {
      if (offset === 0) {
        throw new ApiError(
          409,
          `A conflicting schedule exists for ${ward.name} on ${dateStr} during ${input.startTime} - ${input.endTime}.`
        );
      }
      // On following days, skip already existing conflicting dates
      continue;
    }

    const newSchedule = await prisma.$transaction(async (tx) => {
      const createdSchedule = await tx.waterSchedule.create({
        data: {
          wardId: ward.id,
          scheduledDate: scheduledDateOnly,
          startTime: startDate,
          endTime: endDate,
          status: "SCHEDULED",
          createdBy: createdByUserId,
        },
      });

      // Initialize dispatch in PENDING state with assigned plumber
      await tx.waterDispatch.create({
        data: {
          scheduleId: createdSchedule.id,
          dispatchStatus: "PENDING",
          remarks: input.remarks ?? null,
          plumberId: assignedPlumberId,
        },
      });

      return tx.waterSchedule.findUniqueOrThrow({
        where: { id: createdSchedule.id },
        include: {
          ward: true,
          dispatches: {
            include: { plumber: true },
            orderBy: { createdAt: "desc" },
          },
          changeHistory: {
            orderBy: { changedAt: "desc" },
          },
        },
      });
    });

    const formatted = formatScheduleResponse(newSchedule);
    createdList.push(formatted);
    // Real-time broadcast
    emitRealTimeEvent("waterSchedule:created", formatted, ward.id);
  }

  if (createdList.length === 0) {
    throw new ApiError(409, "Schedules could not be created because conflicting slots already exist for these dates.");
  }

  return createdList[0];
}

/**
 * Service: List water supply schedules with filters
 */
export async function listWaterSchedulesService(filters: {
  wardId?: string | undefined;
  wardNumber?: number | undefined;
  date?: string | undefined;
  status?: string | undefined;
}) {
  const whereClause: any = {};

  if (filters.wardId) {
    whereClause.wardId = filters.wardId;
  } else if (filters.wardNumber) {
    whereClause.ward = { wardNumber: filters.wardNumber };
  }

  if (filters.date) {
    whereClause.scheduledDate = new Date(filters.date);
  }

  if (filters.status && filters.status !== "All") {
    if (filters.status === "CANCELLED") {
      whereClause.status = "CANCELLED";
    }
  }

  const schedules = await prisma.waterSchedule.findMany({
    where: whereClause,
    include: {
      ward: true,
      dispatches: {
        include: { plumber: true },
        orderBy: { createdAt: "desc" },
      },
      changeHistory: {
        orderBy: { changedAt: "desc" },
      },
    },
    orderBy: [
      { scheduledDate: "asc" },
      { startTime: "asc" },
    ],
  });

  return schedules.map(formatScheduleResponse);
}

/**
 * Service: Get single schedule by ID
 */
export async function getWaterScheduleByIdService(scheduleId: string) {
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
 */
export async function rescheduleWaterScheduleService(
  scheduleId: string,
  input: RescheduleScheduleInput,
  changedByUserId: string
) {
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
    : (schedule.scheduledDate.toISOString().split("T")[0] ?? "");

  const newStart = combineDateAndTimeToDate(effectiveDate, input.newStartTime);
  const newEnd = combineDateAndTimeToDate(effectiveDate, input.newEndTime);

  if (newEnd.getTime() <= newStart.getTime()) {
    throw new ApiError(400, "Revised end time must be later than start time");
  }

  const updatedSchedule = await prisma.$transaction(async (tx) => {
    // 1. Record history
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

    // 2. Update schedule timings
    return tx.waterSchedule.update({
      where: { id: schedule.id },
      data: {
        scheduledDate: new Date(effectiveDate),
        startTime: newStart,
        endTime: newEnd,
      },
      include: {
        ward: true,
        dispatches: {
          include: { plumber: true },
          orderBy: { createdAt: "desc" },
        },
        changeHistory: {
          orderBy: { changedAt: "desc" },
        },
      },
    });
  });

  const formatted = formatScheduleResponse(updatedSchedule);

  // Emit real-time event
  emitRealTimeEvent("waterSchedule:updated", formatted, schedule.wardId);

  return formatted;
}

/**
 * Service: Cancel a water supply schedule (Engineer only)
 */
export async function cancelWaterScheduleService(
  scheduleId: string,
  input: CancelScheduleInput,
  cancelledByUserId: string
) {
  const schedule = await prisma.waterSchedule.findUnique({
    where: { id: scheduleId },
    include: {
      dispatches: {
        orderBy: { createdAt: "desc" },
      },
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

  const cancelledSchedule = await prisma.$transaction(async (tx) => {
    // 1. Record reason in change history
    if (input.reason) {
      await tx.scheduleChangeHistory.create({
        data: {
          scheduleId: schedule.id,
          reason: `CANCELLED: ${input.reason}`,
          changedBy: cancelledByUserId,
        },
      });
    }

    // 2. Mark dispatch as CANCELLED if pending
    if (latestDispatch && latestDispatch.dispatchStatus === "PENDING") {
      await tx.waterDispatch.update({
        where: { id: latestDispatch.id },
        data: { dispatchStatus: "CANCELLED" },
      });
    }

    // 3. Mark schedule as CANCELLED
    return tx.waterSchedule.update({
      where: { id: schedule.id },
      data: { status: "CANCELLED" },
      include: {
        ward: true,
        dispatches: {
          include: { plumber: true },
          orderBy: { createdAt: "desc" },
        },
        changeHistory: {
          orderBy: { changedAt: "desc" },
        },
      },
    });
  });

  const formatted = formatScheduleResponse(cancelledSchedule);

  // Emit real-time event
  emitRealTimeEvent("waterSchedule:cancelled", formatted, schedule.wardId);

  return formatted;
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
