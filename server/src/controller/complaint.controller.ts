import type { Request, Response } from "express";
import { ZodError } from "zod";
import { AsyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { prisma } from "../config/db.js";
import {
  submitComplaintSchema,
  assignComplaintSchema,
  reassignComplaintSchema,
  updateAssignmentStatusSchema,
  submitReportSchema,
  resolveComplaintSchema,
  rejectComplaintSchema,
  complaintListQuerySchema,
} from "../utils/validations/complaintValidation.js";
import {
  getComplaintCategoriesService,
  submitComplaintService,
  getCitizenComplaintsService,
  getCitizenComplaintDetailService,
  deleteCitizenComplaintService,
  getComplaintTimelineService,
  getClerkComplaintsService,
  getClerkComplaintDetailService,
  assignComplaintService,
  reassignComplaintService,
  getAssignedComplaintsService,
  updateAssignmentStatusService,
  submitComplaintReportService,
  resolveComplaintService,
  rejectComplaintService,
  getEngineerComplaintsService,
  getDepartmentStaffService,
  submitEngineerInstructionsService,
  getMyNotificationsService,
  markNotificationReadService,
  markAllNotificationsReadService,
} from "../services/complaint.services.js";

const getParam = (param: string | string[] | undefined): string =>
  Array.isArray(param) ? (param[0] ?? "") : (param ?? "");

const getValidationErrors = (error: ZodError) =>
  error.issues.map(({ path, message }) => ({ path, message }));

const getValidationErrorMessage = (error: ZodError, fallback: string) => {
  const firstIssue = error.issues[0];
  return firstIssue?.message || fallback;
};

async function getEmployeeDepartmentIds(userId: string): Promise<string[]> {
  const depts = await prisma.employeeDepartment.findMany({
    where: { employeeId: userId, isActive: true },
    select: { departmentId: true },
  });
  return depts.map((d) => d.departmentId);
}

export const getComplaintCategoriesController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    const department = typeof req.query.department === "string" ? req.query.department : undefined;
    const categories = await getComplaintCategoriesService(department);
    return res.status(200).json(ApiResponse.success("Complaint categories retrieved successfully", categories));
  }
);

export const submitComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "CITIZEN") {
      throw new ApiError(403, "Only authenticated citizens can submit complaints");
    }

    const validation = submitComplaintSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid complaint data"),
        getValidationErrors(validation.error)
      );
    }

    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : undefined;
    const result = await submitComplaintService(validation.data, req.user.id, files);
    return res.status(201).json(ApiResponse.success("Complaint submitted successfully", result, 201));
  }
);

export const getCitizenComplaintsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "CITIZEN") {
      throw new ApiError(403, "Only citizens can access their complaints");
    }

    const validation = complaintListQuerySchema.safeParse(req.query);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid query parameters"),
        getValidationErrors(validation.error)
      );
    }

    const result = await getCitizenComplaintsService(req.user.id, validation.data);
    return res.status(200).json(ApiResponse.success("Complaints retrieved successfully", result));
  }
);

export const getCitizenComplaintDetailController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "CITIZEN") {
      throw new ApiError(403, "Only citizens can access their complaint details");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const result = await getCitizenComplaintDetailService(complaintId, req.user.id);
    return res.status(200).json(ApiResponse.success("Complaint retrieved successfully", result));
  }
);

export const deleteCitizenComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "CITIZEN") {
      throw new ApiError(403, "Only citizens can delete their complaints");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const result = await deleteCitizenComplaintService(complaintId, req.user.id);
    return res.status(200).json(ApiResponse.success("Complaint deleted successfully", result));
  }
);

export const getComplaintTimelineController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const result = await getComplaintTimelineService(complaintId, req.user.id, req.user.userType);
    return res.status(200).json(ApiResponse.success("Complaint timeline retrieved successfully", result));
  }
);

export const getClerkComplaintsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const validation = complaintListQuerySchema.safeParse(req.query);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid query parameters"),
        getValidationErrors(validation.error)
      );
    }

    const result = await getClerkComplaintsService(req.user.id, departmentIds, validation.data);
    return res.status(200).json(ApiResponse.success("Department complaints retrieved successfully", result));
  }
);

export const getClerkComplaintDetailController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await getClerkComplaintDetailService(complaintId, departmentIds);
    return res.status(200).json(ApiResponse.success("Complaint retrieved successfully", result));
  }
);

export const assignComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = assignComplaintSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid assignment data"),
        getValidationErrors(validation.error)
      );
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await assignComplaintService(complaintId, validation.data, req.user.id, departmentIds);
    return res.status(200).json(ApiResponse.success("Complaint assigned successfully", result));
  }
);

export const reassignComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = reassignComplaintSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid reassignment data"),
        getValidationErrors(validation.error)
      );
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await reassignComplaintService(complaintId, validation.data, req.user.id, departmentIds);
    return res.status(200).json(ApiResponse.success("Complaint reassigned successfully", result));
  }
);

export const getAssignedComplaintsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const validation = complaintListQuerySchema.safeParse(req.query);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid query parameters"),
        getValidationErrors(validation.error)
      );
    }

    const result = await getAssignedComplaintsService(req.user.id, validation.data);
    return res.status(200).json(ApiResponse.success("Assigned complaints retrieved successfully", result));
  }
);

export const updateAssignmentStatusController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = updateAssignmentStatusSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid status update data"),
        getValidationErrors(validation.error)
      );
    }

    const result = await updateAssignmentStatusService(complaintId, req.user.id, validation.data);
    return res.status(200).json(ApiResponse.success("Assignment status updated successfully", result));
  }
);

export const submitReportController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = submitReportSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid report data"),
        getValidationErrors(validation.error)
      );
    }

    const result = await submitComplaintReportService(complaintId, req.user.id, validation.data);
    return res.status(201).json(ApiResponse.success("Report submitted successfully", result, 201));
  }
);

export const resolveComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = resolveComplaintSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid resolution data"),
        getValidationErrors(validation.error)
      );
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await resolveComplaintService(complaintId, validation.data, req.user.id, departmentIds);
    return res.status(200).json(ApiResponse.success("Complaint resolved successfully", result));
  }
);

export const rejectComplaintController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = rejectComplaintSchema.safeParse(req.body);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid rejection data"),
        getValidationErrors(validation.error)
      );
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await rejectComplaintService(complaintId, validation.data, req.user.id, departmentIds);
    return res.status(200).json(ApiResponse.success("Complaint rejected successfully", result));
  }
);

export const getEngineerComplaintsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const validation = complaintListQuerySchema.safeParse(req.query);
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid query parameters"),
        getValidationErrors(validation.error)
      );
    }

    const result = await getEngineerComplaintsService(req.user.id, departmentIds, validation.data);
    return res.status(200).json(ApiResponse.success("Engineer complaints retrieved successfully", result));
  }
);

export const getDepartmentStaffController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const staff = await getDepartmentStaffService(departmentIds);
    return res.status(200).json(ApiResponse.success("Department staff retrieved successfully", staff));
  }
);

export const submitEngineerInstructionsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user || req.user.userType !== "EMPLOYEE") {
      throw new ApiError(403, "Employee access required");
    }

    const complaintId = getParam(req.params.complaintId);
    if (!complaintId) {
      throw new ApiError(400, "Complaint ID is required");
    }

    const validation = submitReportSchema.safeParse({
      ...req.body,
      reportType: "ENGINEER_INSTRUCTIONS",
    });
    if (!validation.success) {
      throw new ApiError(
        400,
        getValidationErrorMessage(validation.error, "Invalid instructions data"),
        getValidationErrors(validation.error)
      );
    }

    const departmentIds = await getEmployeeDepartmentIds(req.user.id);
    if (departmentIds.length === 0) {
      throw new ApiError(403, "No active department assignment found for employee");
    }

    const result = await submitEngineerInstructionsService(
      complaintId,
      req.user.id,
      validation.data,
      departmentIds
    );
    return res.status(201).json(ApiResponse.success("Engineer instructions submitted successfully", result, 201));
  }
);

export const getMyNotificationsController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }
    const result = await getMyNotificationsService(req.user.id);
    return res.status(200).json(ApiResponse.success("Notifications retrieved successfully", result));
  }
);

export const markNotificationReadController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }
    const notificationId = getParam(req.params.notificationId);
    if (!notificationId) {
      throw new ApiError(400, "Notification ID is required");
    }
    const result = await markNotificationReadService(notificationId, req.user.id);
    return res.status(200).json(ApiResponse.success("Notification marked as read", result));
  }
);

export const markAllNotificationsReadController = AsyncHandler.wrap(
  async (req: Request, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }
    const result = await markAllNotificationsReadService(req.user.id);
    return res.status(200).json(ApiResponse.success("All notifications marked as read", result));
  }
);
