import type { Request, Response } from "express";
import { ZodError } from "zod";
import { AsyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  createScheduleSchema,
  rescheduleScheduleSchema,
  cancelScheduleSchema,
} from "../utils/validations/scheduleValidation.js";
import {
  createWaterScheduleService,
  listWaterSchedulesService,
  getWaterScheduleByIdService,
  rescheduleWaterScheduleService,
  cancelWaterScheduleService,
  listMunicipalWardsService,
  getPlumbersService,
  getCalendarOverviewService,
  reassignRulePlumberService,
} from "../services/waterSchedule.services.js";

const getParam = (param: string | string[] | undefined): string =>
  Array.isArray(param) ? (param[0] ?? "") : (param ?? "");

const getValidationErrors = (error: ZodError) =>
  error.issues.map(({ path, message }) => ({ path, message }));

const getValidationErrorMessage = (error: ZodError, fallback: string) => {
  const firstIssue = error.issues[0];
  return firstIssue?.message || fallback;
};

/**
 * GET /api/v1/water-schedules/calendar/overview
 * Overview of dates with scheduled water supply
 */
export const getCalendarOverviewController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const { wardId, startDate, endDate } = req.query;
    const result = await getCalendarOverviewService({
      wardId: typeof wardId === "string" ? wardId : undefined,
      startDate: typeof startDate === "string" ? startDate : undefined,
      endDate: typeof endDate === "string" ? endDate : undefined,
    });
    return res.status(200).json(ApiResponse.success("Calendar overview retrieved successfully", result));
  }
);

/**
 * GET /api/v1/water-schedules/plumbers
 * Returns list of active plumbers for assignment dropdown
 */
export const getPlumbersController = AsyncHandler.wrap(
  async (_req: Request, res: Response) => {
    const plumbers = await getPlumbersService();
    return res.status(200).json(ApiResponse.success("Plumbers retrieved successfully", plumbers));
  }
);

/**
 * POST /api/v1/water-schedules
 * Engineer creates a new schedule
 */
export const createWaterScheduleController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const validation = createScheduleSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid schedule details"),
        getValidationErrors(validation.error)
      );
    }

    const result = await createWaterScheduleService(validation.data, req.user.id);
    return res.status(201).json(ApiResponse.success("Water supply schedule created successfully", result, 201));
  }
);

/**
 * GET /api/v1/water-schedules
 * List water supply schedules (Engineer, Citizen, or Internal view)
 */
export const listWaterSchedulesController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const { wardId, wardNumber, date, status } = req.query;

    const filters: {
      wardId?: string | undefined;
      wardNumber?: number | undefined;
      date?: string | undefined;
      status?: string | undefined;
    } = {};

    if (typeof wardId === "string") filters.wardId = wardId;
    if (typeof wardNumber === "string") filters.wardNumber = parseInt(wardNumber, 10);
    if (typeof date === "string") filters.date = date;
    if (typeof status === "string") filters.status = status;

    const result = await listWaterSchedulesService(filters);
    return res.status(200).json(ApiResponse.success("Water supply schedules retrieved successfully", result));
  }
);

/**
 * GET /api/v1/water-schedules/:scheduleId
 * Get specific schedule detail
 */
export const getWaterScheduleByIdController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const scheduleId = getParam(req.params.scheduleId);
    if (!scheduleId) {
      throw new ApiError(400, "Schedule ID is required");
    }

    const result = await getWaterScheduleByIdService(scheduleId);
    return res.status(200).json(ApiResponse.success("Water schedule retrieved successfully", result));
  }
);

/**
 * PATCH /api/v1/water-schedules/:scheduleId/reschedule
 * Engineer reschedules a water window with mandatory reason
 */
export const rescheduleWaterScheduleController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const scheduleId = getParam(req.params.scheduleId);
    if (!scheduleId) {
      throw new ApiError(400, "Schedule ID is required");
    }

    const validation = rescheduleScheduleSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid rescheduling details"),
        getValidationErrors(validation.error)
      );
    }

    const result = await rescheduleWaterScheduleService(scheduleId, validation.data, req.user.id);
    return res.status(200).json(ApiResponse.success("Water schedule rescheduled successfully", result));
  }
);

/**
 * PATCH /api/v1/water-schedules/:scheduleId/cancel
 * Engineer cancels a schedule
 */
export const cancelWaterScheduleController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const scheduleId = getParam(req.params.scheduleId);
    if (!scheduleId) {
      throw new ApiError(400, "Schedule ID is required");
    }

    const validation = cancelScheduleSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid cancellation details"),
        getValidationErrors(validation.error)
      );
    }

    const result = await cancelWaterScheduleService(scheduleId, validation.data, req.user.id);
    return res.status(200).json(ApiResponse.success("Water schedule cancelled successfully", result));
  }
);

/**
 * GET /api/v1/public/wards or /api/v1/wards
 * Returns all 15 municipal wards
 */
export const listMunicipalWardsController = AsyncHandler.wrap(
  async (_req: Request, res: Response) => {
    const result = await listMunicipalWardsService();
    return res.status(200).json(ApiResponse.success("Municipal wards retrieved successfully", result));
  }
);

/**
 * GET /api/v1/public/wards/:wardId/water-schedules
 * Returns public schedules for a specific ward
 */
export const getPublicWardSchedulesController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const wardId = getParam(req.params.wardId);
    const date = typeof req.query.date === "string" ? req.query.date : undefined;

    const filters: { wardId?: string; date?: string } = {};
    if (wardId) filters.wardId = wardId;
    if (date) filters.date = date;

    const result = await listWaterSchedulesService(filters);
    return res.status(200).json(ApiResponse.success("Ward water schedules retrieved successfully", result));
  }
);

/**
 * PATCH /api/v1/water-schedules/rules/:ruleId/reassign
 * Engineer reassigns the plumber on a recurring schedule rule
 */
export const reassignRulePlumberController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }
    const ruleId = getParam(req.params.ruleId);
    if (!ruleId) {
      throw new ApiError(400, "Rule ID is required");
    }
    const { plumberId } = req.body;
    if (!plumberId || typeof plumberId !== "string") {
      throw new ApiError(400, "plumberId is required");
    }
    const result = await reassignRulePlumberService(ruleId, plumberId, req.user.id);
    return res.status(200).json(ApiResponse.success("Plumber reassigned successfully", result));
  }
);
