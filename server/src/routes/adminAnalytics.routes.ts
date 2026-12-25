import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireAdmin } from "../middleware/admin.middleware.js";
import {
  getAdminOverviewController,
  getAdminWaterAnalyticsController,
  getAdminComplaintAnalyticsController,
  getAdminWardAnalyticsController,
  getAdminEmployeeAnalyticsController,
  getAdminAttentionController,
  getAdminComplaintDetailController,
} from "../controller/adminAnalytics.controller.js";

const adminAnalyticsRouter = Router();

adminAnalyticsRouter.use(authenticate, requireAdmin);
adminAnalyticsRouter.get("/overview", getAdminOverviewController);
adminAnalyticsRouter.get("/water-schedules", getAdminWaterAnalyticsController);
adminAnalyticsRouter.get("/complaints", getAdminComplaintAnalyticsController);
adminAnalyticsRouter.get("/complaints/:complaintId", getAdminComplaintDetailController);
adminAnalyticsRouter.get("/wards", getAdminWardAnalyticsController);
adminAnalyticsRouter.get("/employees", getAdminEmployeeAnalyticsController);
adminAnalyticsRouter.get("/attention-required", getAdminAttentionController);

export { adminAnalyticsRouter };
