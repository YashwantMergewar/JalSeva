import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Check, Clock, AlertCircle } from "lucide-react-native";

export type CivicBadgeType =
  | "regular-pressure"
  | "public-access"
  | "scheduled"
  | "delayed"
  | "read-only"
  | "adjusted"
  | "weekend"
  | "regular-supply";

interface CivicStatusBadgeProps {
  type: CivicBadgeType;
  label?: string;
}

export default function CivicStatusBadge({ type, label }: CivicStatusBadgeProps) {
  switch (type) {
    case "regular-pressure":
      return (
        <View style={[styles.badge, styles.tealBadge]}>
          <View style={styles.iconCircle}>
            <Check size={10} color="#006f63" strokeWidth={3} />
          </View>
          <Text style={styles.tealText}>{label || "Regular Pressure"}</Text>
        </View>
      );

    case "public-access":
      return (
        <View style={[styles.badge, styles.tealBadge]}>
          <Text style={[styles.tealText, styles.uppercase]}>{label || "PUBLIC ACCESS"}</Text>
        </View>
      );

    case "scheduled":
      return (
        <View style={[styles.badge, styles.tealBadge]}>
          <View style={styles.greenDot} />
          <Text style={styles.tealText}>{label || "Scheduled"}</Text>
        </View>
      );

    case "delayed":
      return (
        <View style={[styles.badge, styles.redBadge]}>
          <Text style={styles.redText}>{label || "DELAYED"}</Text>
        </View>
      );

    case "read-only":
      return (
        <View style={[styles.badge, styles.grayBadge]}>
          <Text style={styles.grayText}>{label || "Read-Only"}</Text>
        </View>
      );

    case "adjusted":
      return (
        <View style={[styles.badge, styles.tealBadge]}>
          <Text style={styles.tealText}>{label || "+2 Hrs Adjusted"}</Text>
        </View>
      );

    case "weekend":
      return (
        <View style={[styles.badge, styles.blueBadge]}>
          <Text style={styles.blueText}>{label || "Weekend Adjustment"}</Text>
        </View>
      );

    case "regular-supply":
    default:
      return (
        <View style={[styles.badge, styles.grayBadge]}>
          <Text style={styles.grayText}>{label || "Regular Supply"}</Text>
        </View>
      );
  }
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  tealBadge: {
    backgroundColor: "#8df1e0",
  },
  tealText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#006f63",
  },
  redBadge: {
    backgroundColor: "#ba1a1a",
  },
  redText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
  grayBadge: {
    backgroundColor: "#eae8e7",
  },
  grayText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#424654",
  },
  blueBadge: {
    backgroundColor: "#dae2ff",
  },
  blueText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#0040a1",
  },
  iconCircle: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: "#006f63",
    alignItems: "center",
    justifyContent: "center",
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#006f63",
  },
  uppercase: {
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
});
