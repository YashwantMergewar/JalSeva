import { Stack } from "expo-router";

export default function WaterScheduleLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="select-ward" />
      <Stack.Screen name="[wardId]/index" />
      <Stack.Screen name="[wardId]/[scheduleId]" />
    </Stack>
  );
}
