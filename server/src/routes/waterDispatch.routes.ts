import { Router } from "express";
import { authenticate } from "../middleware/auth.middleware.js";
import { requirePlumber } from "../middleware/role.middleware.js";
import {
  listPlumberDispatchesController,
  getPlumberDispatchByIdController,
  startPlumberDispatchController,
  completePlumberDispatchController,
  getPlumberCalendarDatesController,
} from "../controller/waterDispatch.controller.js";

const waterDispatchRouter = Router();

// All plumber dispatch routes are strictly protected
waterDispatchRouter.use(authenticate, requirePlumber);

waterDispatchRouter.get("/", listPlumberDispatchesController);
waterDispatchRouter.get("/calendar/dates", getPlumberCalendarDatesController);
waterDispatchRouter.get("/:dispatchId", getPlumberDispatchByIdController);
waterDispatchRouter.patch("/:dispatchId/start", startPlumberDispatchController);
waterDispatchRouter.patch("/:dispatchId/complete", completePlumberDispatchController);

export { waterDispatchRouter };

