import { Server as SocketIOServer } from "socket.io";
import type { Server as HttpServer } from "http";
import { config } from "./env.js";

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.NODE_ENV === "development" ? true : (config.FRONTEND_URL || true),
      credentials: true,
    },
    pingTimeout: 30000,
    pingInterval: 10000,
  });

  io.on("connection", (socket) => {
    // Join public room by default
    socket.join("public");

    // Clients can subscribe to specific wards or rooms
    socket.on("join:ward", (wardId: string) => {
      if (wardId) {
        socket.join(`ward:${wardId}`);
      }
    });

    socket.on("leave:ward", (wardId: string) => {
      if (wardId) {
        socket.leave(`ward:${wardId}`);
      }
    });

    socket.on("join:role", (roleName: string) => {
      if (roleName) {
        socket.join(`role:${roleName}`);
      }
    });

    socket.on("disconnect", () => {
      // Automatic room cleanup by socket.io
    });
  });

  console.log("[Socket.IO] Real-time engine initialized");
  return io;
}

export function getIO(): SocketIOServer | null {
  return io;
}

export interface RealTimePayload {
  [key: string]: any;
}

/**
 * Emits real-time event across connected clients and targeted rooms.
 * Required events:
 * - waterSchedule:created
 * - waterSchedule:updated
 * - waterSchedule:cancelled
 * - waterDispatch:updated
 */
export function emitRealTimeEvent(
  event: "waterSchedule:created" | "waterSchedule:updated" | "waterSchedule:cancelled" | "waterDispatch:updated",
  payload: RealTimePayload,
  wardId?: string
): void {
  if (!io) return;

  try {
    // 1. Emit to public channel
    io.to("public").emit(event, payload);

    // 2. If ward is specified, emit to ward room
    if (wardId) {
      io.to(`ward:${wardId}`).emit(event, payload);
    }

    // 3. Emit globally to ensure all active screens receive updates
    io.emit(event, payload);
  } catch (err) {
    console.error(`[Socket.IO] Failed to emit event ${event}:`, err);
  }
}
