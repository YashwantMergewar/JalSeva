import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { apiClient } from "../api/client";
import { API_ENDPOINTS } from "../api/endpoints";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Enables system-tray notifications for this signed-in device. */
export async function registerDeviceForPushNotifications(): Promise<void> {
  if (!Device.isDevice) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("task-alerts", {
      name: "Task alerts",
      description: "Complaint and water-dispatch assignments",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: "#0040A1",
      sound: "default",
    });
  }

  const current = await Notifications.getPermissionsAsync();
  const permission = current.status === "granted"
    ? current
    : await Notifications.requestPermissionsAsync();
  if (permission.status !== "granted") return;

  try {
    const token = (await Notifications.getExpoPushTokenAsync()).data;
    await apiClient.post(API_ENDPOINTS.AUTH.PUSH_TOKEN, { token, platform: Platform.OS });
  } catch (error) {
    // Expo Go cannot receive remote push notifications on modern Android SDKs;
    // do not interrupt normal use when a development build is not installed.
    console.warn("[Push] Device registration skipped:", error);
  }
}
