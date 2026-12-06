import { Router } from "express";
import {
  listWaterSchedulesController,
  getWaterScheduleByIdController,
  getPublicWardSchedulesController,
  listMunicipalWardsController,
} from "../controller/waterSchedule.controller.js";

const publicRouter = Router();

// ─── Public Unauthenticated Endpoints ──────────────────────────────────────────
publicRouter.get("/wards", listMunicipalWardsController);
publicRouter.get("/wards/:wardId/water-schedules", getPublicWardSchedulesController);
publicRouter.get("/water-schedules", listWaterSchedulesController);
publicRouter.get("/water-schedules/:scheduleId", getWaterScheduleByIdController);

export { publicRouter };
