import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { config } from "./env.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { prisma } from "./db.js";

let io: SocketIOServer | null = null;

interface SocketUser {
  id: string;
  userType: "CITIZEN" | "EMPLOYEE";
  roleId: string | null;
  roleName: string | null;
  departmentIds: string[];
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.NODE_ENV === "development" ? true : (config.FRONTEND_URL || true),
      credentials: true,
    },
    pingTimeout: 30000,
    pingInterval: 10000,
  });

  // JWT authentication middleware
  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const rawToken =
        typeof socket.handshake.auth?.token === "string"
          ? socket.handshake.auth.token
          : typeof authHeader === "string" && authHeader.startsWith("Bearer ")
          ? authHeader.slice("Bearer ".length).trim()
          : null;

      if (!rawToken) {
        // Allow unauthenticated connections for public data (water schedules)
        socket.data.user = null;
        return next();
      }

      const payload = verifyAccessToken(rawToken);

      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          userType: true,
          roleId: true,
          isActive: true,
          role: { select: { name: true } },
          employeeDepartment: {
            where: { isActive: true },
            select: { departmentId: true },
          },
        },
      });

      if (!user || !user.isActive) {
        return next(new Error("Authentication failed: User not found or inactive"));
      }

      socket.data.user = {
        id: user.id,
        userType: user.userType,
        roleId: user.roleId,
        roleName: user.role?.name || null,
        departmentIds: user.employeeDepartment.map((ed) => ed.departmentId),
      } satisfies SocketUser;

      next();
    } catch {
      // Allow connection without user data for public water schedule access
      socket.data.user = null;
      next();
    }
  });

  io.on("connection", (socket) => {
    // Join public room by default
    socket.join("public");

    const user = socket.data.user as SocketUser | null;

    if (user) {
      // Auto-join authorized rooms based on verified JWT & DB record
      socket.join(`user:${user.id}`);

      if (user.roleName) {
        socket.join(`role:${user.roleName}`);
      }

      for (const deptId of user.departmentIds) {
        socket.join(`department:${deptId}`);
        if (user.roleName) {
          socket.join(`department:${deptId}:role:${user.roleName}`);
        }
      }
    }

    // Public ward subscription (for water schedule events)
    socket.on("join:ward", (wardId: string) => {
      if (wardId && typeof wardId === "string") {
        socket.join(`ward:${wardId}`);
      }
    });

    socket.on("leave:ward", (wardId: string) => {
      if (wardId && typeof wardId === "string") {
        socket.leave(`ward:${wardId}`);
      }
    });

    socket.on("disconnect", () => {
      // Automatic room cleanup by socket.io
    });
  });

  console.log("[Socket.IO] Real-time engine initialized (JWT-authenticated)");
  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

/**
 * Force-disconnects all active authenticated Socket.IO connections for a user.
 */
export function disconnectUserSockets(userId: string): void {
  if (!io || !userId) return;
  try {
    io.in(`user:${userId}`).disconnectSockets(true);
  } catch (err) {
    console.error(`[Socket.IO] Failed to disconnect sockets for user ${userId}:`, err);
  }
}

export interface RealTimePayload {
  [key: string]: unknown;
}

type WaterEvent =
  | "waterSchedule:created"
  | "waterSchedule:updated"
  | "waterSchedule:cancelled"
  | "waterDispatch:updated";

type ComplaintEvent =
  | "complaint:created"
  | "complaint:assigned"
  | "complaint:statusChanged"
  | "complaint:resolved"
  | "complaint:rejected"
  | "complaint:reportSubmitted"
  | "complaint:deleted";

type RealTimeEvent = WaterEvent | ComplaintEvent;

export interface EmitEventOptions {
  wardId?: string;
  userId?: string;
  departmentId?: string;
  roleName?: string;
}

/**
 * Emits real-time event across connected clients and targeted rooms.
 * Supports passing wardId string directly for backward compatibility with water schedule services.
 */
export function emitRealTimeEvent(
  event: RealTimeEvent,
  payload: RealTimePayload,
  optionsOrWardId?: string | EmitEventOptions
): void {
  if (!io) return;

  const options: EmitEventOptions | undefined =
    typeof optionsOrWardId === "string"
      ? { wardId: optionsOrWardId }
      : optionsOrWardId;

  try {
    // Water schedule events: broadcast publicly (backward compatible)
    if (event.startsWith("waterSchedule:") || event.startsWith("waterDispatch:")) {
      io.to("public").emit(event, payload);
      if (options?.wardId) {
        io.to(`ward:${options.wardId}`).emit(event, payload);
      }
      io.emit(event, payload);
      return;
    }

    // Complaint events: targeted emission only (never broadcast globally)
    // Admin users are not restricted to one complaint department, so include
    // the existing ADMIN role room in every complaint event.
    io.to("role:ADMIN").emit(event, payload);
    if (options?.userId) {
      io.to(`user:${options.userId}`).emit(event, payload);
    }
    if (options?.departmentId) {
      io.to(`department:${options.departmentId}`).emit(event, payload);
    }
    if (options?.departmentId && options?.roleName) {
      io.to(`department:${options.departmentId}:role:${options.roleName}`).emit(event, payload);
    }
    if (options?.roleName && !options?.departmentId) {
      io.to(`role:${options.roleName}`).emit(event, payload);
    }
  } catch (err) {
    console.error(`[Socket.IO] Failed to emit event ${event}:`, err);
  }
}
