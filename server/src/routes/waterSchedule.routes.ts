import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireEngineer } from "../middleware/role.middleware.js";
import {
  createWaterScheduleController,
  listWaterSchedulesController,
  getWaterScheduleByIdController,
  rescheduleWaterScheduleController,
  cancelWaterScheduleController,
} from "../controller/waterSchedule.controller.js";

const waterScheduleRouter = Router();

// Public / Authenticated read operations
waterScheduleRouter.get("/", listWaterSchedulesController);
waterScheduleRouter.get("/:scheduleId", getWaterScheduleByIdController);

// Protected Engineer-only mutations
waterScheduleRouter.post("/", authenticate, requireEngineer, createWaterScheduleController);
waterScheduleRouter.patch("/:scheduleId/reschedule", authenticate, requireEngineer, rescheduleWaterScheduleController);
waterScheduleRouter.patch("/:scheduleId/cancel", authenticate, requireEngineer, cancelWaterScheduleController);

export { waterScheduleRouter };
