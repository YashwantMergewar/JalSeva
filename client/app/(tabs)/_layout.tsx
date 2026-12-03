import { Tabs } from "expo-router";
import {
  Bell,
  ClipboardList,
  House,
  UserRound,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);
  const tabHeight = 58 + bottomPadding;

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#0649aa",
        tabBarInactiveTintColor: "#222222",
        tabBarStyle: {
          height: tabHeight,
          borderTopWidth: 1,
          borderTopColor: "#c3c6d6",
          backgroundColor: "#fff",
          paddingBottom: bottomPadding,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <House color={color} size={24} strokeWidth={1.8} />,
        }}
      />
      <Tabs.Screen
        name="complaints"
        options={{
          title: "Complaints",
          tabBarIcon: ({ color }) => (
            <ClipboardList color={color} size={24} strokeWidth={1.8} />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Notifications",
          tabBarIcon: ({ color }) => <Bell color={color} size={24} strokeWidth={1.8} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <UserRound color={color} size={24} strokeWidth={1.8} />,
        }}
      />
      {/* citizen-only tabs – hidden from guest tab bar */}
      <Tabs.Screen name="services" options={{ href: null }} />
      <Tabs.Screen name="bills" options={{ href: null }} />
      {/* Guest water-schedule flow – hidden from tab bar */}
      <Tabs.Screen name="water-schedule" options={{ tabBarItemStyle: { display: "none" } }} />
    </Tabs>
  );
}
