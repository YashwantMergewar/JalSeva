import React from "react";
import { View, Text, StyleSheet, Pressable, Linking } from "react-native";
import { Headphones, Phone } from "lucide-react-native";

interface EmergencyContactCardProps {
  number?: string;
  label?: string;
}

export default function EmergencyContactCard({
  number = "1916",
  label = "PIPELINE BURST • WATER QUALITY DESK",
}: EmergencyContactCardProps) {
  const handleCall = () => {
    Linking.openURL(`tel:${number}`).catch(() => {});
  };

  return (
    <View style={styles.card}>
      {/* Left Icon */}
      <View style={styles.iconCircle}>
        <Headphones size={20} color="#006f63" strokeWidth={2.2} />
      </View>

      {/* Middle Text Details */}
      <View style={styles.textWrap}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        <View style={styles.numberRow}>
          <Text style={styles.number}>{number}</Text>
          <View style={styles.tollFreeBadge}>
            <Text style={styles.tollFreeText}>Toll-Free 24x7</Text>
          </View>
        </View>
      </View>

      {/* Right Call Button */}
      <Pressable
        style={styles.callBtn}
        onPress={handleCall}
        accessibilityRole="button"
        accessibilityLabel={`Call emergency desk at ${number}`}
      >
        <Phone size={15} color="#ffffff" strokeWidth={2.5} />
        <Text style={styles.callBtnText}>Call</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#eae8e7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#8df1e0",
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: {
    flex: 1,
  },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: "#424654",
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  numberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  number: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1b1c1c",
    letterSpacing: -0.5,
  },
  tollFreeBadge: {
    backgroundColor: "#daf6f0",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: "#8df1e0",
  },
  tollFreeText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#006f63",
  },
  callBtn: {
    height: 38,
    paddingHorizontal: 14,
    backgroundColor: "#006b5f",
    borderRadius: 19,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  callBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
