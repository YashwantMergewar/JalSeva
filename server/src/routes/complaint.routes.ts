import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";
import { uploadEvidence } from "../middleware/upload.middleware.js";
import {
  getComplaintCategoriesController,
  submitComplaintController,
  getCitizenComplaintsController,
  getCitizenComplaintDetailController,
  deleteCitizenComplaintController,
  getComplaintTimelineController,
  getClerkComplaintsController,
  getClerkComplaintDetailController,
  assignComplaintController,
  reassignComplaintController,
  getAssignedComplaintsController,
  updateAssignmentStatusController,
  submitReportController,
  resolveComplaintController,
  rejectComplaintController,
  getEngineerComplaintsController,
  getDepartmentStaffController,
  submitEngineerInstructionsController,
  getMyNotificationsController,
  markNotificationReadController,
  markAllNotificationsReadController,
} from "../controller/complaint.controller.js";

const router = Router();

// ==========================================
// Public routes
// ==========================================
router.get("/categories", getComplaintCategoriesController);

// ==========================================
// Citizen routes (authenticated citizens only)
// ==========================================
router.post("/", authenticate, uploadEvidence, submitComplaintController);
router.get("/my", authenticate, getCitizenComplaintsController);
router.get("/my/:complaintId", authenticate, getCitizenComplaintDetailController);
router.delete("/my/:complaintId", authenticate, deleteCitizenComplaintController);

// ==========================================
// Clerk routes (Junior Clerk, Senior Clerk, Admin)
// ==========================================
const requireClerk = requireRole(["JUNIOR_CLERK", "SENIOR_CLERK"]);
const requireDepartmentManager = requireRole(["JUNIOR_CLERK", "SENIOR_CLERK", "ENGINEER", "ADMIN"]);

router.get("/department-staff", authenticate, requireDepartmentManager, getDepartmentStaffController);
router.get("/clerk", authenticate, requireClerk, getClerkComplaintsController);
router.get("/clerk/:complaintId", authenticate, requireClerk, getClerkComplaintDetailController);
router.patch("/:complaintId/assign", authenticate, requireClerk, assignComplaintController);
router.patch("/:complaintId/reassign", authenticate, requireClerk, reassignComplaintController);
// Closure decisions belong to clerks. Engineers can only add technical instructions.
router.patch("/:complaintId/resolve", authenticate, requireClerk, resolveComplaintController);
router.patch("/:complaintId/reject", authenticate, requireClerk, rejectComplaintController);

// ==========================================
// Employee routes (assigned employees - plumber, engineer, etc.)
// ==========================================
const requireEmployee = requireRole(["PLUMBER", "ENGINEER", "JUNIOR_CLERK", "SENIOR_CLERK", "ADMIN"]);

router.get("/assigned", authenticate, requireEmployee, getAssignedComplaintsController);
router.patch("/:complaintId/assignment-status", authenticate, requireEmployee, updateAssignmentStatusController);
router.post("/:complaintId/report", authenticate, requireEmployee, submitReportController);

// ==========================================
// Engineer routes
// ==========================================
const requireEngineerRole = requireRole(["ENGINEER", "ADMIN"]);

router.get("/engineer", authenticate, requireEngineerRole, getEngineerComplaintsController);
router.get("/engineer/:complaintId", authenticate, requireEngineerRole, getClerkComplaintDetailController);
router.post("/:complaintId/instructions", authenticate, requireEngineerRole, submitEngineerInstructionsController);

// ==========================================
// Shared authenticated routes
// ==========================================
router.get("/notifications/my", authenticate, getMyNotificationsController);
router.patch("/notifications/read-all", authenticate, markAllNotificationsReadController);
router.patch("/notifications/:notificationId/read", authenticate, markNotificationReadController);
router.get("/:complaintId/timeline", authenticate, getComplaintTimelineController);

export { router as complaintRouter };
