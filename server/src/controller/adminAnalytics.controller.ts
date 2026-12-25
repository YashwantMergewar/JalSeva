import type { Request, Response } from "express";
import { AsyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import {
  parseAnalyticsRange,
  getAdminOverview,
  getWaterAnalytics,
  getComplaintAnalytics,
  getWardAnalytics,
  getEmployeeAnalytics,
  getAttentionRequired,
  getAdminComplaintDetail,
} from "../services/adminAnalytics.services.js";

function getRange(req: Request) {
  const preset = typeof req.query.preset === "string" ? req.query.preset : "today";
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate : undefined;
  const endDate = typeof req.query.endDate === "string" ? req.query.endDate : undefined;
  return parseAnalyticsRange(preset, startDate, endDate);
}

function getWardId(req: Request) {
  return typeof req.query.wardId === "string" && req.query.wardId ? req.query.wardId : undefined;
}

export const getAdminOverviewController = AsyncHandler.wrap(async (req: Request, res: Response) => {
  const data = await getAdminOverview(getRange(req));
  res.status(200).json(ApiResponse.success("Admin overview fetched successfully", data));
});

export const getAdminWaterAnalyticsController = AsyncHandler.wrap(async (req: Request, res: Response) => {
  const data = await getWaterAnalytics(getRange(req), getWardId(req));
  res.status(200).json(ApiResponse.success("Water schedule analytics fetched successfully", data));
});

export const getAdminComplaintAnalyticsController = AsyncHandler.wrap(async (req: Request, res: Response) => {
  const data = await getComplaintAnalytics(getRange(req), getWardId(req));
  res.status(200).json(ApiResponse.success("Complaint analytics fetched successfully", data));
});

export const getAdminWardAnalyticsController = AsyncHandler.wrap(async (req: Request, res: Response) => {
  const data = await getWardAnalytics(getRange(req));
  res.status(200).json(ApiResponse.success("Ward analytics fetched successfully", data));
});

export const getAdminEmployeeAnalyticsController = AsyncHandler.wrap(async (_req: Request, res: Response) => {
  const data = await getEmployeeAnalytics();
  res.status(200).json(ApiResponse.success("Employee operational analytics fetched successfully", data));
});

export const getAdminAttentionController = AsyncHandler.wrap(async (_req: Request, res: Response) => {
  const data = await getAttentionRequired();
  res.status(200).json(ApiResponse.success("Operational attention items fetched successfully", data));
});

export const getAdminComplaintDetailController = AsyncHandler.wrap(async (req: Request, res: Response) => {
  const complaintId = typeof req.params.complaintId === "string" ? req.params.complaintId : "";
  if (!complaintId) throw new ApiError(400, "Complaint ID is required");
  const data = await getAdminComplaintDetail(complaintId);
  res.status(200).json(ApiResponse.success("Complaint details fetched successfully", data));
});
