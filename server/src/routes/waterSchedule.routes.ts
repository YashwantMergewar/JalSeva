import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireEngineer } from "../middleware/role.middleware.js";
import {
  createWaterScheduleController,
  listWaterSchedulesController,
  getWaterScheduleByIdController,
  rescheduleWaterScheduleController,
  cancelWaterScheduleController,
  getPlumbersController,
  getCalendarOverviewController,
  reassignRulePlumberController,
} from "../controller/waterSchedule.controller.js";

const waterScheduleRouter = Router();

// Plumbers list for Engineer dropdown assignment
waterScheduleRouter.get("/plumbers", authenticate, getPlumbersController);

// Public / Authenticated read operations
waterScheduleRouter.get("/", listWaterSchedulesController);
waterScheduleRouter.get("/calendar/overview", getCalendarOverviewController);
waterScheduleRouter.get("/:scheduleId", getWaterScheduleByIdController);

// Protected Engineer-only mutations
waterScheduleRouter.post("/", authenticate, requireEngineer, createWaterScheduleController);
waterScheduleRouter.patch("/:scheduleId/reschedule", authenticate, requireEngineer, rescheduleWaterScheduleController);
waterScheduleRouter.patch("/:scheduleId/cancel", authenticate, requireEngineer, cancelWaterScheduleController);
waterScheduleRouter.patch("/rules/:ruleId/reassign", authenticate, requireEngineer, reassignRulePlumberController);

export { waterScheduleRouter };

