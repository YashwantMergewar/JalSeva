import { prisma } from "../config/db.js";
import { config } from "../config/env.js";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/** Registers the current device. Tokens are unique, so signing in on a shared
 * device moves delivery to the current account instead of leaking alerts. */
export async function registerPushToken(userId: string, token: string, platform: string) {
  if (!config.PUSH_NOTIFICATIONS_ENABLED) return null;

  return prisma.pushToken.upsert({
    where: { token },
    create: { userId, token, platform },
    update: { userId, platform },
  });
}

/** Push delivery is best effort: a temporary Expo outage must never block task assignment. */
export async function sendPushNotificationToUser(
  userId: string,
  title: string,
  body: string,
  data: Record<string, string> = {}
) {
  if (!config.PUSH_NOTIFICATIONS_ENABLED) return;

  const tokens = await prisma.pushToken.findMany({ where: { userId }, select: { token: true } });
  if (!tokens.length) return;

  try {
    await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(tokens.map(({ token }) => ({
        to: token,
        title,
        body,
        sound: "default",
        channelId: "task-alerts",
        priority: "high",
        data,
      }))),
    });
  } catch (error) {
    console.warn("[Push] Expo delivery failed:", error);
  }
}
