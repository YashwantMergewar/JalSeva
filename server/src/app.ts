import express from 'express';
import type { ErrorRequestHandler } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { ApiError } from './utils/ApiError.js';
import { ApiResponse } from './utils/ApiResponse.js';
import { userRouter } from './routes/user.routes.js';
import { employeeRouter, activationLimiter, verifyTokenLimiter } from './routes/employee.routes.js';
import { activateAccountController, verifyTokenController } from './controller/employee.controller.js';
import { waterScheduleRouter } from './routes/waterSchedule.routes.js';
import { publicRouter } from './routes/publicSchedule.routes.js';
import { waterDispatchRouter } from './routes/waterDispatch.routes.js';
import { complaintRouter } from './routes/complaint.routes.js';
import { config, isProduction } from './config/env.js';
import { adminAnalyticsRouter } from './routes/adminAnalytics.routes.js';

const app = express()
if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(cors({
  origin: config.NODE_ENV === "development" ? true : (config.FRONTEND_URL || true),
  credentials: true
}));

app.use(express.json({limit: "50mb"}));
app.use(express.urlencoded({extended: true, limit: "50mb"}));
app.use(express.static("public"));
app.use(cookieParser());

app.use((req, _res, next) => {
    console.log(`[API] ${req.method} ${req.originalUrl}`);
    next();
});

// Direct auth activation endpoints (satisfies task spec /api/auth/activate-account)
app.post("/api/auth/activate-account", activationLimiter, activateAccountController);
app.post("/api/v1/auth/activate-account", activationLimiter, activateAccountController);
app.get("/api/auth/verify-token", verifyTokenLimiter, verifyTokenController);
app.get("/api/v1/auth/verify-token", verifyTokenLimiter, verifyTokenController);

app.use("/api/v1/users", userRouter);
app.use("/api/v1/employees", employeeRouter);

// Water Scheduling and Dispatch Management routes
app.use("/api/v1/water-schedules", waterScheduleRouter);
app.use("/api/water-schedules", waterScheduleRouter);
app.use("/api/v1/public", publicRouter);
app.use("/api/public", publicRouter);
app.use("/api/v1/wards", publicRouter);
app.use("/api/v1/plumber/dispatches", waterDispatchRouter);
app.use("/api/plumber/dispatches", waterDispatchRouter);

// Complaint Management routes
app.use("/api/v1/complaints", complaintRouter);
app.use("/api/v1/admin/analytics", adminAnalyticsRouter);


const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ApiError) {
        return res.status(err.statusCode).json(
            ApiResponse.error(err.message, err.errors),
        );
    }

    if (err && typeof err === "object" && "name" in err && err.name === "MulterError") {
        if ("code" in err && (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE")) {
            return res.status(400).json(
                ApiResponse.error("You can upload a maximum of 5 evidence files per complaint."),
            );
        }
        const message = err instanceof Error ? err.message : "File upload error";
        return res.status(400).json(ApiResponse.error(message));
    }
    
    const message = err instanceof Error ? err.message : "Internal Server Error";

    return res.status(500).json(ApiResponse.error(message));
};

app.use(errorHandler);

export default app;
