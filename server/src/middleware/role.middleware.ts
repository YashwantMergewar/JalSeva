import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError.js";
import { prisma } from "../config/db.js";

/**
 * Middleware factory: Requires user to be an EMPLOYEE with one of the allowed roles.
 */
export const requireRole = (allowedRoles: string[]) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new ApiError(401, "Authentication failed");
      }

      if (req.user.userType !== "EMPLOYEE") {
        throw new ApiError(403, "Access denied: Employee accounts only");
      }

      if (!req.user.roleId) {
        throw new ApiError(403, "Access denied: No role assigned");
      }

      const role = await prisma.role.findUnique({
        where: { id: req.user.roleId },
        select: { name: true },
      });

      if (!role || !allowedRoles.includes(role.name)) {
        throw new ApiError(
          403,
          `Access denied: Required role: ${allowedRoles.join(" or ")} (Current: ${role?.name || "None"})`
        );
      }

      next();
    } catch (error) {
      if (error instanceof ApiError) {
        next(error);
        return;
      }
      next(new ApiError(403, "Access denied"));
    }
  };
};

export const requireEngineer = requireRole(["ENGINEER", "ADMIN"]);
export const requirePlumber = requireRole(["PLUMBER", "ADMIN"]);
