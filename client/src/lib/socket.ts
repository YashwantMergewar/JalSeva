import { io, Socket } from "socket.io-client";
import { BASE_API_URL } from "../api/client";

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
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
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
  }

  // If the singleton exists but is disconnected (e.g. app came back from background),
  // explicitly reconnect it so screens get live updates immediately.
  if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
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
