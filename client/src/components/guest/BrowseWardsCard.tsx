import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Map, ChevronRight } from "lucide-react-native";

interface BrowseWardsCardProps {
  onPress: () => void;
}

export default function BrowseWardsCard({ onPress }: BrowseWardsCardProps) {
  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Browse All 15 Wards Master timing chart and ward schedules"
    >
      <View style={styles.left}>
        <View style={styles.iconCircle}>
          <Map size={20} color="#0040a1" strokeWidth={2} />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title}>Browse All 15 Wards</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            Master timing chart & ward schedules
          </Text>
        </View>
      </View>

      <View style={styles.chevronCircle}>
        <ChevronRight size={18} color="#424654" strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#eae8e7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#dae2ff",
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  subtitle: {
    fontSize: 12.5,
    color: "#737785",
    marginTop: 2,
  },
  chevronCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#f5f3f3",
    alignItems: "center",
    justifyContent: "center",
  },
});
