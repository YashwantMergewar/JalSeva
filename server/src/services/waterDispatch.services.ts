import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";
import { emitRealTimeEvent } from "../config/socket.js";
import { formatDispatchLabel, formatScheduleResponse } from "./waterSchedule.services.js";
import type { PlumberDispatchActionInput } from "../utils/validations/scheduleValidation.js";

/**
 * Service: List dispatches accessible to Plumber
 */
export async function listPlumberDispatchesService(
  plumberUserId: string,
  filters: { status?: string; wardId?: string }
) {
  const whereClause: any = {
    schedule: {
      status: { not: "CANCELLED" },
    },
  };

  if (filters.status && filters.status !== "All") {
    whereClause.dispatchStatus = filters.status;
  }

  if (filters.wardId) {
    whereClause.schedule.wardId = filters.wardId;
  }

  // A plumber can view dispatches assigned to them OR unassigned (pending) dispatches in the municipality
  whereClause.OR = [
    { plumberId: plumberUserId },
    { plumberId: null },
  ];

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
    orderBy: { createdAt: "desc" },
  });

  return dispatches.map((d) => ({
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

  // Authorization check: If already assigned to another plumber, reject
  if (dispatch.plumberId && dispatch.plumberId !== plumberUserId) {
    throw new ApiError(403, "This dispatch is assigned to a different plumber");
  }

  // Allowed transition check: Must be PENDING
  if (dispatch.dispatchStatus !== "PENDING") {
    throw new ApiError(
      400,
      `Cannot start dispatch: Current status is already "${dispatch.dispatchStatus}". Expected transition from "PENDING".`
    );
  }

  const now = new Date();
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

  // Authorization check
  if (dispatch.plumberId && dispatch.plumberId !== plumberUserId) {
    throw new ApiError(403, "This dispatch is assigned to a different plumber");
  }

  // Allowed transition check: Must be DISPATCHED or IN_PROGRESS
  if (dispatch.dispatchStatus !== "DISPATCHED" && dispatch.dispatchStatus !== "IN_PROGRESS") {
    throw new ApiError(
      400,
      `Cannot complete dispatch: Current status is "${dispatch.dispatchStatus}". Expected status "DISPATCHED" or "IN_PROGRESS".`
    );
  }

  const now = new Date();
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
