import { io, Socket } from "socket.io-client";
import { BASE_API_URL } from "../api/client";
import { getStoredAccessToken } from "../utils/storage";

// Extract origin for Socket.io (e.g., http://192.168.31.191:5000 from http://192.168.31.191:5000/api/v1)
const SOCKET_SERVER_URL = BASE_API_URL.replace(/\/api\/v1\/?$/, "");

let socketInstance: Socket | null = null;

/**
 * Returns the singleton Socket.io client instance.
 * If the instance already exists but is disconnected (e.g. after a network drop),
 * it is reconnected rather than returned dead.
 */
export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_SERVER_URL, {
      // React Native's XHR layer cannot reliably handle the polling → websocket
      // upgrade handshake; using websocket-only avoids the xhr poll error entirely.
      transports: ["websocket"],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
      auth: async (cb) => {
        try {
          const token = await getStoredAccessToken();
          cb(token ? { token } : {});
        } catch {
          cb({});
        }
      },
    });

    socketInstance.on("connect", () => {
      console.log("[Socket.io Client] Connected to real-time server at", SOCKET_SERVER_URL);
    });

    socketInstance.on("disconnect", (reason) => {
      console.log("[Socket.io Client] Disconnected:", reason);
    });

    // Use console.warn instead of console.error so transient reconnection
    // attempts don't trigger the red "Console Error" overlay in Expo dev tools.
    socketInstance.on("connect_error", (error) => {
      console.warn("[Socket.io Client] Connection error:", error.message);
    });

    socketInstance.connect();
  }

  // If the singleton exists but is disconnected (e.g. app came back from background),
  // explicitly reconnect it so screens get live updates immediately.
  if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
}

/**
 * Re-authenticates the socket connection (e.g. after login/logout)
 */
export function reconnectSocketWithAuth(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance.connect();
  } else {
    getSocket();
  }
}

/**
 * Join a specific ward's real-time room
 */
export function joinWardRoom(wardId: string): void {
  const socket = getSocket();
  if (socket && wardId) {
    socket.emit("join:ward", wardId);
  }
}

/**
 * Leave a specific ward's real-time room
 */
export function leaveWardRoom(wardId: string): void {
  const socket = getSocket();
  if (socket && wardId) {
    socket.emit("leave:ward", wardId);
  }
}

export type RealTimeScheduleEvent =
  | "waterSchedule:created"
  | "waterSchedule:updated"
  | "waterSchedule:cancelled"
  | "waterDispatch:updated";

export type RealTimeComplaintEvent =
  | "complaint:created"
  | "complaint:assigned"
  | "complaint:statusChanged"
  | "complaint:resolved"
  | "complaint:rejected"
  | "complaint:reportSubmitted"
  | "complaint:deleted";

/**
 * Subscribes to water schedule and dispatch updates.
 * Returns an unsubscribe callback for easy cleanup in useEffect.
 */
export function subscribeToWaterEvents(
  callback: (event: RealTimeScheduleEvent, payload: any) => void
): () => void {
  const socket = getSocket();

  const handleCreated = (payload: any) => callback("waterSchedule:created", payload);
  const handleUpdated = (payload: any) => callback("waterSchedule:updated", payload);
  const handleCancelled = (payload: any) => callback("waterSchedule:cancelled", payload);
  const handleDispatch = (payload: any) => callback("waterDispatch:updated", payload);

  socket.on("waterSchedule:created", handleCreated);
  socket.on("waterSchedule:updated", handleUpdated);
  socket.on("waterSchedule:cancelled", handleCancelled);
  socket.on("waterDispatch:updated", handleDispatch);

  return () => {
    socket.off("waterSchedule:created", handleCreated);
    socket.off("waterSchedule:updated", handleUpdated);
    socket.off("waterSchedule:cancelled", handleCancelled);
    socket.off("waterDispatch:updated", handleDispatch);
  };
}

/**
 * Subscribes to complaint real-time updates (authenticated rooms only).
 * Returns an unsubscribe callback for easy cleanup in useEffect.
 */
export function subscribeToComplaintEvents(
  callback: (event: RealTimeComplaintEvent, payload: any) => void
): () => void {
  const socket = getSocket();

  const handleCreated = (payload: any) => callback("complaint:created", payload);
  const handleAssigned = (payload: any) => callback("complaint:assigned", payload);
  const handleStatusChanged = (payload: any) => callback("complaint:statusChanged", payload);
  const handleResolved = (payload: any) => callback("complaint:resolved", payload);
  const handleRejected = (payload: any) => callback("complaint:rejected", payload);
  const handleReportSubmitted = (payload: any) => callback("complaint:reportSubmitted", payload);
  const handleDeleted = (payload: any) => callback("complaint:deleted", payload);

  socket.on("complaint:created", handleCreated);
  socket.on("complaint:assigned", handleAssigned);
  socket.on("complaint:statusChanged", handleStatusChanged);
  socket.on("complaint:resolved", handleResolved);
  socket.on("complaint:rejected", handleRejected);
  socket.on("complaint:reportSubmitted", handleReportSubmitted);
  socket.on("complaint:deleted", handleDeleted);

  return () => {
    socket.off("complaint:created", handleCreated);
    socket.off("complaint:assigned", handleAssigned);
    socket.off("complaint:statusChanged", handleStatusChanged);
    socket.off("complaint:resolved", handleResolved);
    socket.off("complaint:rejected", handleRejected);
    socket.off("complaint:reportSubmitted", handleReportSubmitted);
    socket.off("complaint:deleted", handleDeleted);
  };
}
