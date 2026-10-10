import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Droplet, Waves } from "lucide-react-native";

export default function WaterInfoCard() {
  return (
    <View style={styles.cardContainer}>
      <View style={styles.topRow}>
        <View style={styles.badge}>
          <Droplet size={13} color="#ffffff" strokeWidth={2.5} />
          <Text style={styles.badgeText}>DAILY WATER SUPPLY</Text>
        </View>
        <View style={styles.waveIconCircle}>
          <Waves size={20} color="#ffffff" strokeWidth={2} />
        </View>
      </View>

      <Text style={styles.bodyText}>
        Potable water is supplied approximately once daily according to the municipal water distribution schedule.
      </Text>

      {/* Decorative subtle wave curve */}
      <View style={styles.decorativeCurve} />
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#0040a1",
    borderRadius: 16,
    padding: 18,
    position: "relative",
    overflow: "hidden",
    shadowColor: "#0040a1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 6,
  },
  badgeText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  waveIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  bodyText: {
    color: "#ffffff",
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: "400",
    letterSpacing: -0.1,
    paddingRight: 8,
  },
  decorativeCurve: {
    position: "absolute",
    bottom: -30,
    right: -20,
    width: 140,
    height: 90,
    borderRadius: 50,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
});
