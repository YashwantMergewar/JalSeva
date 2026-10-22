import type { Request, Response } from "express";
import { ZodError } from "zod";
import { AsyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { plumberDispatchActionSchema } from "../utils/validations/scheduleValidation.js";
import {
  listPlumberDispatchesService,
  getPlumberDispatchByIdService,
  startPlumberDispatchService,
  completePlumberDispatchService,
  getPlumberCalendarDatesService,
} from "../services/waterDispatch.services.js";

const getParam = (param: string | string[] | undefined): string =>
  Array.isArray(param) ? (param[0] ?? "") : (param ?? "");

const getValidationErrors = (error: ZodError) =>
  error.issues.map(({ path, message }) => ({ path, message }));

const getValidationErrorMessage = (error: ZodError, fallback: string) => {
  const firstIssue = error.issues[0];
  return firstIssue?.message || fallback;
};

/**
 * GET /api/v1/plumber/dispatches
 * Plumber lists assigned/available field dispatches
 */
export const listPlumberDispatchesController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const { status, wardId, date, scope } = req.query;
    const filters: {
      status?: string;
      wardId?: string;
      date?: string;
      scope?: "today" | "upcoming" | "history" | "all";
    } = {};
    if (typeof status === "string") filters.status = status;
    if (typeof wardId === "string") filters.wardId = wardId;
    if (typeof date === "string") filters.date = date;
    if (typeof scope === "string" && ["today", "upcoming", "history", "all"].includes(scope)) {
      filters.scope = scope as any;
    }

    const result = await listPlumberDispatchesService(req.user.id, filters);
    return res.status(200).json(ApiResponse.success("Plumber dispatches retrieved successfully", result));
  }
);

/**
 * GET /api/v1/plumber/calendar
 * Dates containing assigned tasks for the authenticated plumber
 */
export const getPlumberCalendarDatesController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const { startDate, endDate } = req.query;
    const result = await getPlumberCalendarDatesService(
      req.user.id,
      typeof startDate === "string" ? startDate : undefined,
      typeof endDate === "string" ? endDate : undefined
    );
    return res.status(200).json(ApiResponse.success("Plumber calendar dates retrieved successfully", result));
  }
);

/**
 * GET /api/v1/plumber/dispatches/:dispatchId
 * Plumber views a single dispatch task
 */
export const getPlumberDispatchByIdController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const dispatchId = getParam(req.params.dispatchId);
    if (!dispatchId) {
      throw new ApiError(400, "Dispatch ID is required");
    }

    const result = await getPlumberDispatchByIdService(dispatchId);
    return res.status(200).json(ApiResponse.success("Dispatch details retrieved successfully", result));
  }
);

/**
 * PATCH /api/v1/plumber/dispatches/:dispatchId/start
 * Plumber confirms field dispatch has started
 */
export const startPlumberDispatchController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const dispatchId = getParam(req.params.dispatchId);
    if (!dispatchId) {
      throw new ApiError(400, "Dispatch ID is required");
    }

    const validation = plumberDispatchActionSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid dispatch remarks"),
        getValidationErrors(validation.error)
      );
    }

    const result = await startPlumberDispatchService(dispatchId, req.user.id, validation.data);
    return res.status(200).json(ApiResponse.success("Dispatch successfully confirmed as started", result));
  }
);

/**
 * PATCH /api/v1/plumber/dispatches/:dispatchId/complete
 * Plumber confirms field dispatch has completed
 */
export const completePlumberDispatchController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const dispatchId = getParam(req.params.dispatchId);
    if (!dispatchId) {
      throw new ApiError(400, "Dispatch ID is required");
    }

    const validation = plumberDispatchActionSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid dispatch completion details"),
        getValidationErrors(validation.error)
      );
    }

    const result = await completePlumberDispatchService(dispatchId, req.user.id, validation.data);
    return res.status(200).json(ApiResponse.success("Dispatch successfully confirmed as completed", result));
  }
);
