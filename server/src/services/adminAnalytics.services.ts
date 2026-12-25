import { prisma } from "../config/db.js";
import { ApiError } from "../utils/ApiError.js";

export type AnalyticsPreset = "today" | "7d" | "30d" | "month";

export interface AnalyticsRange {
  start: Date;
  end: Date;
  label: string;
}

function startOfLocalDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

function endOfLocalDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

export function parseAnalyticsRange(
  preset?: string,
  startDate?: string,
  endDate?: string,
): AnalyticsRange {
  const now = new Date();

  if (startDate || endDate) {
    if (!startDate || !endDate) {
      throw new ApiError(400, "Both startDate and endDate are required");
    }
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T23:59:59.999`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      throw new ApiError(400, "Invalid custom date range");
    }
    return { start, end, label: `${startDate} to ${endDate}` };
  }

  if (preset === "month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start: startOfLocalDay(start), end: endOfLocalDay(now), label: "This month" };
  }
  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { start: startOfLocalDay(start), end: endOfLocalDay(now), label: "Last 30 days" };
  }
  if (preset === "7d" || preset === "week") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { start: startOfLocalDay(start), end: endOfLocalDay(now), label: "Last 7 days" };
  }
  const start = startOfLocalDay(now);
  return { start, end: endOfLocalDay(now), label: "Today" };
}

async function getScheduleStatusDistribution(range: AnalyticsRange) {
  const scheduleWhere = { scheduledDate: { gte: range.start, lte: range.end } };
  const [scheduled, ongoing, completed, cancelled] = await Promise.all([
    prisma.waterSchedule.count({ where: { ...scheduleWhere, status: "SCHEDULED" } }),
    prisma.waterSchedule.count({ where: { ...scheduleWhere, status: "ONGOING" } }),
    prisma.waterSchedule.count({ where: { ...scheduleWhere, status: "COMPLETED" } }),
    prisma.waterSchedule.count({ where: { ...scheduleWhere, status: "CANCELLED" } }),
  ]);
  return [
    { status: "SCHEDULED", count: scheduled },
    { status: "ONGOING", count: ongoing },
    { status: "COMPLETED", count: completed },
    { status: "CANCELLED", count: cancelled },
  ];
}

async function getDispatchStatusDistribution(range: AnalyticsRange) {
  const dispatchWhere = { schedule: { scheduledDate: { gte: range.start, lte: range.end } } };
  const statuses = ["PENDING", "DISPATCHED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
  const counts = await Promise.all(statuses.map((status) =>
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: status } }),
  ));
  return statuses.map((status, index) => ({ status, count: counts[index] ?? 0 }));
}

export async function getAdminOverview(range: AnalyticsRange) {
  const scheduleWhere = { scheduledDate: { gte: range.start, lte: range.end } };
  const dispatchWhere = { schedule: { scheduledDate: { gte: range.start, lte: range.end } } };
  const complaintWhere = { createdAt: { gte: range.start, lte: range.end } };

  const [
    totalSchedules,
    rescheduledSchedules,
    cancelledSchedules,
    completedDispatches,
    pendingDispatches,
    dispatchedDispatches,
    inProgressDispatches,
    cancelledDispatches,
    totalComplaints,
    pendingComplaints,
    assignedComplaints,
    inProgressComplaints,
    resolvedComplaints,
    rejectedComplaints,
    closedComplaints,
    activeWards,
  ] = await Promise.all([
    prisma.waterSchedule.count({ where: scheduleWhere }),
    prisma.waterSchedule.count({
      where: { scheduledDate: scheduleWhere.scheduledDate, OR: [{ isOverride: true }, { changeHistory: { some: {} } }] },
    }),
    prisma.waterSchedule.count({ where: { ...scheduleWhere, status: "CANCELLED" } }),
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: "COMPLETED" } }),
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: "PENDING" } }),
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: "DISPATCHED" } }),
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: "IN_PROGRESS" } }),
    prisma.waterDispatch.count({ where: { ...dispatchWhere, dispatchStatus: "CANCELLED" } }),
    prisma.complaint.count({ where: complaintWhere }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "PENDING" } }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "ASSIGNED" } }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "IN_PROGRESS" } }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "RESOLVED" } }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "REJECTED" } }),
    prisma.complaint.count({ where: { ...complaintWhere, status: "CLOSED" } }),
    prisma.ward.count({ where: { isActive: true } }),
  ]);

  const delayedDispatches = await prisma.waterDispatch.count({
    where: {
      dispatchStatus: { in: ["PENDING", "DISPATCHED", "IN_PROGRESS"] },
      schedule: {
        scheduledDate: scheduleWhere.scheduledDate,
        endTime: { lt: new Date() },
        status: { not: "CANCELLED" },
      },
    },
  }).catch(() => 0);

  const resolvedInPeriod = await prisma.complaint.findMany({
    where: { resolvedAt: { gte: range.start, lte: range.end } },
    select: { createdAt: true, resolvedAt: true },
  });
  const resolutionSamples = resolvedInPeriod.filter((item) => item.resolvedAt);
  const averageResolutionMs = resolutionSamples.length
    ? resolutionSamples.reduce((sum, item) => sum + (item.resolvedAt!.getTime() - item.createdAt.getTime()), 0) / resolutionSamples.length
    : 0;

  return {
    reportingPeriod: { preset: "custom", label: range.label, start: range.start, end: range.end },
    water: {
      totalSchedules,
      completedDispatches,
      pendingDispatches,
      delayedDispatches,
      rescheduledSchedules,
      cancelledSchedules,
      activeWards,
      dispatchStatusDistribution: await getDispatchStatusDistribution(range),
      scheduleStatusDistribution: await getScheduleStatusDistribution(range),
    },
    complaints: {
      totalComplaints,
      pendingComplaints,
      assignedComplaints,
      inProgressComplaints,
      resolvedComplaints,
      rejectedComplaints,
      closedComplaints,
      averageResolutionHours: resolutionSamples.length ? Math.round((averageResolutionMs / 36e5) * 10) / 10 : null,
      unresolvedComplaints: pendingComplaints + assignedComplaints + inProgressComplaints,
    },
    definitions: {
      schedules: "Schedules are counted by scheduledDate. Dispatches are counted separately by their related schedule scheduledDate.",
      complaints: "Complaint totals are counted by createdAt; resolvedWithinPeriod uses resolvedAt and average resolution uses resolvedAt minus createdAt.",
      delayedDispatches: "PENDING, DISPATCHED, or IN_PROGRESS dispatch whose scheduled endTime has passed.",
    },
  };
}

export async function getWaterAnalytics(range: AnalyticsRange, wardId?: string) {
  const scheduleWhere: any = {
    scheduledDate: { gte: range.start, lte: range.end },
    ...(wardId ? { wardId } : {}),
  };
  const dispatchWhere: any = { schedule: { scheduledDate: scheduleWhere.scheduledDate, ...(wardId ? { wardId } : {}) } };

  const [schedules, dispatches, changeHistoryCount, wards, wardScheduleGroups, wardDispatchRows] = await Promise.all([
    prisma.waterSchedule.count({ where: scheduleWhere }),
    prisma.waterDispatch.findMany({
      where: dispatchWhere,
      select: { dispatchStatus: true, actualStartTime: true, actualEndTime: true, completedAt: true, schedule: { select: { wardId: true, endTime: true, status: true } } },
    }),
    prisma.scheduleChangeHistory.count({ where: { changedAt: { gte: range.start, lte: range.end }, ...(wardId ? { schedule: { wardId } } : {}) } }),
    prisma.ward.findMany({ where: { isActive: true }, orderBy: { wardNumber: "asc" }, select: { id: true, wardNumber: true, name: true } }),
    prisma.waterSchedule.groupBy({ by: ["wardId", "status"], where: scheduleWhere, _count: { _all: true } }),
    prisma.waterDispatch.findMany({
      where: { schedule: { scheduledDate: scheduleWhere.scheduledDate } },
      select: { dispatchStatus: true, schedule: { select: { wardId: true, endTime: true, status: true } } },
    }),
  ]);

  const dispatchCounts: Record<string, number> = {};
  let delayedDispatches = 0;
  const now = new Date();
  for (const dispatch of dispatches) {
    dispatchCounts[dispatch.dispatchStatus] = (dispatchCounts[dispatch.dispatchStatus] ?? 0) + 1;
    if (dispatch.dispatchStatus !== "COMPLETED" && dispatch.dispatchStatus !== "CANCELLED" && dispatch.schedule.endTime < now) {
      delayedDispatches += 1;
    }
  }

  const scheduleMap = new Map<string, { total: number; completed: number }>();
  for (const row of wardScheduleGroups) {
    const current = scheduleMap.get(row.wardId) ?? { total: 0, completed: 0 };
    current.total += row._count._all;
    if (row.status === "COMPLETED") current.completed += row._count._all;
    scheduleMap.set(row.wardId, current);
  }

  const wardStats = wards.map((ward) => {
    const schedule = scheduleMap.get(ward.id) ?? { total: 0, completed: 0 };
    const dispatchesForWard = wardDispatchRows.filter((item) => item.schedule.wardId === ward.id);
    const completed = dispatchesForWard.filter((item) => item.dispatchStatus === "COMPLETED").length;
    const pending = dispatchesForWard.filter((item) => item.dispatchStatus === "PENDING" || item.dispatchStatus === "DISPATCHED" || item.dispatchStatus === "IN_PROGRESS").length;
    const delayed = dispatchesForWard.filter((item) => item.dispatchStatus !== "COMPLETED" && item.dispatchStatus !== "CANCELLED" && item.schedule.endTime < now).length;
    return { wardId: ward.id, wardNumber: ward.wardNumber, wardName: ward.name, totalSchedules: schedule.total, completed, pending, delayed };
  });

  const history = await prisma.waterSchedule.findMany({
    where: scheduleWhere,
    orderBy: [{ scheduledDate: "desc" }, { startTime: "desc" }],
    take: 100,
    include: {
      ward: { select: { wardNumber: true, name: true } },
      creator: { select: { fullname: true, employeeId: true } },
      changeHistory: { orderBy: { changedAt: "desc" }, take: 5, include: { changer: { select: { fullname: true } } } },
      dispatches: { include: { plumber: { select: { fullname: true, employeeId: true } } } },
    },
  });

  return {
    reportingPeriod: { label: range.label, start: range.start, end: range.end },
    summary: {
      totalSchedules: schedules,
      completedDispatches: dispatchCounts.COMPLETED ?? 0,
      pendingDispatches: (dispatchCounts.PENDING ?? 0) + (dispatchCounts.DISPATCHED ?? 0) + (dispatchCounts.IN_PROGRESS ?? 0),
      delayedDispatches,
      rescheduledSchedules: changeHistoryCount,
      cancelledSchedules: dispatchCounts.CANCELLED ?? 0,
    },
    scheduleStatusDistribution: await getScheduleStatusDistribution(range),
    dispatchStatusDistribution: await getDispatchStatusDistribution(range),
    wardAnalytics: wardStats,
    history,
  };
}

export async function getComplaintAnalytics(range: AnalyticsRange, wardId?: string) {
  const createdWhere: any = { createdAt: { gte: range.start, lte: range.end }, ...(wardId ? { wardId } : {}) };
  const statusWhere = (status: string) => ({ ...createdWhere, status });
  const [total, pending, assigned, inProgress, resolved, rejected, closed, resolvedRecords, wards, wardGroups, oldest] = await Promise.all([
    prisma.complaint.count({ where: createdWhere }),
    prisma.complaint.count({ where: statusWhere("PENDING") }),
    prisma.complaint.count({ where: statusWhere("ASSIGNED") }),
    prisma.complaint.count({ where: statusWhere("IN_PROGRESS") }),
    prisma.complaint.count({ where: statusWhere("RESOLVED") }),
    prisma.complaint.count({ where: statusWhere("REJECTED") }),
    prisma.complaint.count({ where: statusWhere("CLOSED") }),
    prisma.complaint.findMany({
      where: { resolvedAt: { gte: range.start, lte: range.end }, ...(wardId ? { wardId } : {}) },
      select: { createdAt: true, resolvedAt: true },
    }),
    prisma.ward.findMany({ where: { isActive: true }, orderBy: { wardNumber: "asc" }, select: { id: true, wardNumber: true, name: true } }),
    prisma.complaint.groupBy({ by: ["wardId", "status"], where: createdWhere, _count: { _all: true } }),
    prisma.complaint.findFirst({
      where: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] }, ...(wardId ? { wardId } : {}) },
      orderBy: { createdAt: "asc" },
      select: { id: true, referenceNumber: true, createdAt: true, status: true, description: true },
    }),
  ]);

  const samples = resolvedRecords.filter((item) => item.resolvedAt);
  const averageMs = samples.length
    ? samples.reduce((sum, item) => sum + (item.resolvedAt!.getTime() - item.createdAt.getTime()), 0) / samples.length
    : 0;

  const wardMap = new Map<string, Record<string, number>>();
  for (const row of wardGroups) {
    if (!row.wardId) continue;
    const current = wardMap.get(row.wardId) ?? {};
    current[row.status] = row._count._all;
    wardMap.set(row.wardId, current);
  }
  const wardAnalytics = wards.map((ward) => {
    const counts = wardMap.get(ward.id) ?? {};
    return {
      wardId: ward.id,
      wardNumber: ward.wardNumber,
      wardName: ward.name,
      total: Object.values(counts).reduce((sum, value) => sum + value, 0),
      pending: counts.PENDING ?? 0,
      inProgress: (counts.ASSIGNED ?? 0) + (counts.IN_PROGRESS ?? 0),
      resolved: counts.RESOLVED ?? 0,
    };
  });

  return {
    reportingPeriod: { label: range.label, start: range.start, end: range.end },
    summary: {
      totalComplaints: total,
      pendingComplaints: pending,
      assignedComplaints: assigned,
      inProgressComplaints: inProgress,
      resolvedComplaints: resolved,
      rejectedComplaints: rejected,
      closedComplaints: closed,
      unresolvedComplaints: pending + assigned + inProgress,
      resolvedWithinPeriod: samples.length,
      averageResolutionHours: samples.length ? Math.round((averageMs / 36e5) * 10) / 10 : null,
      oldestPendingComplaint: oldest,
    },
    statusDistribution: [
      { status: "PENDING", count: pending },
      { status: "ASSIGNED", count: assigned },
      { status: "IN_PROGRESS", count: inProgress },
      { status: "RESOLVED", count: resolved },
      { status: "REJECTED", count: rejected },
      { status: "CLOSED", count: closed },
    ],
    wardAnalytics,
  };
}

export async function getWardAnalytics(range: AnalyticsRange) {
  const [water, complaints] = await Promise.all([
    getWaterAnalytics(range),
    getComplaintAnalytics(range),
  ]);
  return {
    reportingPeriod: water.reportingPeriod,
    wards: water.wardAnalytics.map((ward) => {
      const complaint = complaints.wardAnalytics.find((item) => item.wardId === ward.wardId);
      return {
        ...ward,
        complaintTotal: complaint?.total ?? 0,
        complaintPending: complaint?.pending ?? 0,
        complaintInProgress: complaint?.inProgress ?? 0,
        complaintResolved: complaint?.resolved ?? 0,
      };
    }),
  };
}

export async function getEmployeeAnalytics() {
  const [activeEmployees, roleRows, dispatchRows, complaintAssignments] = await Promise.all([
    prisma.user.count({ where: { userType: "EMPLOYEE", isActive: true } }),
    prisma.user.findMany({
      where: { userType: "EMPLOYEE", isActive: true },
      select: { role: { select: { name: true } } },
    }),
    prisma.waterDispatch.findMany({
      where: { plumberId: { not: null } },
      select: { dispatchStatus: true, plumberId: true, plumber: { select: { id: true, fullname: true, employeeId: true, role: { select: { name: true } } } } },
    }),
    prisma.complaintAssignment.findMany({
      where: { unassignedAt: null },
      select: { status: true, assignedTo: true, assignee: { select: { id: true, fullname: true, employeeId: true, role: { select: { name: true } } } } },
    }),
  ]);

  const roleCounts = { ENGINEER: 0, PLUMBER: 0, JUNIOR_CLERK: 0, SENIOR_CLERK: 0, ADMIN: 0 };
  for (const row of roleRows) {
    const role = row.role?.name as keyof typeof roleCounts | undefined;
    if (role && role in roleCounts) roleCounts[role] += 1;
  }

  const employees = new Map<string, any>();
  for (const dispatch of dispatchRows) {
    if (!dispatch.plumber) continue;
    const current = employees.get(dispatch.plumber.id) ?? {
      employeeId: dispatch.plumber.id,
      employeeNumber: dispatch.plumber.employeeId,
      fullname: dispatch.plumber.fullname,
      role: dispatch.plumber.role?.name ?? null,
      assignedDispatches: 0,
      completedDispatches: 0,
      pendingDispatches: 0,
      complaintAssignments: 0,
    };
    current.assignedDispatches += 1;
    if (dispatch.dispatchStatus === "COMPLETED") current.completedDispatches += 1;
    if (dispatch.dispatchStatus !== "COMPLETED" && dispatch.dispatchStatus !== "CANCELLED") current.pendingDispatches += 1;
    employees.set(dispatch.plumber.id, current);
  }
  for (const assignment of complaintAssignments) {
    const assignee = assignment.assignee;
    if (!assignee) continue;
    const current = employees.get(assignee.id) ?? {
      employeeId: assignee.id,
      employeeNumber: assignee.employeeId,
      fullname: assignee.fullname,
      role: assignee.role?.name ?? null,
      assignedDispatches: 0,
      completedDispatches: 0,
      pendingDispatches: 0,
      complaintAssignments: 0,
    };
    current.complaintAssignments += 1;
    employees.set(assignee.id, current);
  }

  return {
    summary: { activeEmployees, engineers: roleCounts.ENGINEER, plumbers: roleCounts.PLUMBER, clerks: roleCounts.JUNIOR_CLERK + roleCounts.SENIOR_CLERK },
    roleCounts,
    employees: Array.from(employees.values()),
  };
}

export async function getAttentionRequired() {
  const now = new Date();
  const [pendingComplaints, delayedDispatches, highVolumeWards, oldestComplaint, overdueSchedules] = await Promise.all([
    prisma.complaint.findMany({
      where: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } },
      orderBy: { createdAt: "asc" },
      take: 50,
      select: {
        id: true,
        referenceNumber: true,
        status: true,
        priority: true,
        description: true,
        createdAt: true,
        ward: { select: { wardNumber: true, name: true } },
      },
    }),
    prisma.waterDispatch.findMany({
      where: {
        dispatchStatus: { in: ["PENDING", "DISPATCHED", "IN_PROGRESS"] },
        schedule: { endTime: { lt: now }, status: { not: "CANCELLED" } },
      },
      take: 50,
      select: {
        id: true,
        dispatchStatus: true,
        schedule: { select: { id: true, scheduledDate: true, endTime: true, ward: { select: { wardNumber: true, name: true } } } },
      },
    }),
    prisma.complaint.findMany({
      where: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } },
      select: { wardId: true },
    }),
    prisma.complaint.findFirst({
      where: { status: { in: ["PENDING", "ASSIGNED", "IN_PROGRESS"] } },
      orderBy: { createdAt: "asc" },
      select: { id: true, referenceNumber: true, createdAt: true, status: true },
    }),
    prisma.waterSchedule.count({
      where: { status: { in: ["SCHEDULED", "ONGOING"] }, endTime: { lt: now }, dispatches: { none: { dispatchStatus: "COMPLETED" } } },
    }),
  ]);

  const volumeMap = new Map<string, number>();
  for (const item of highVolumeWards) {
    if (item.wardId) volumeMap.set(item.wardId, (volumeMap.get(item.wardId) ?? 0) + 1);
  }
  const volumeRows = Array.from(volumeMap, ([wardId, count]) => ({ wardId, count }));
  const wardIds = volumeRows.map((item) => item.wardId);
  const wardRows = await prisma.ward.findMany({ where: { id: { in: wardIds } }, select: { id: true, wardNumber: true, name: true } });
  const wardsById = new Map(wardRows.map((ward) => [ward.id, ward]));
  const averageVolume = volumeRows.length
    ? volumeRows.reduce((sum, item) => sum + item.count, 0) / volumeRows.length
    : 0;
  const highVolume = volumeRows
    .filter((item) => item.count >= Math.max(averageVolume * 1.5, 3))
    .map((item) => ({
      ward: wardsById.get(item.wardId) ?? null,
      unresolvedCount: item.count,
    }));

  return {
    pendingComplaints: pendingComplaints.map((complaint) => ({
      ...complaint,
      unresolvedDays: Math.max(0, Math.floor((now.getTime() - complaint.createdAt.getTime()) / 864e5)),
    })),
    delayedDispatches,
    overdueSchedules,
    highVolumeWards: highVolume,
    oldestPendingComplaint: oldestComplaint,
  };
}

export async function getAdminComplaintDetail(complaintId: string) {
  const complaint = await prisma.complaint.findUnique({
    where: { id: complaintId },
    include: {
      category: true,
      citizen: { select: { id: true, fullname: true, mobile_no: true, email: true } },
      ward: true,
      address: true,
      department: true,
      attachments: true,
      assignments: {
        include: {
          assignee: { select: { id: true, fullname: true, employeeId: true, role: { select: { name: true } } } },
          assigner: { select: { id: true, fullname: true, employeeId: true, role: { select: { name: true } } } },
        },
      },
      events: {
        orderBy: { createdAt: "desc" },
        include: { performer: { select: { id: true, fullname: true, role: { select: { name: true } } } } },
      },
      reports: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, fullname: true, role: { select: { name: true } } } } },
      },
    },
  });
  if (!complaint) throw new ApiError(404, "Complaint not found");
  return complaint;
}
