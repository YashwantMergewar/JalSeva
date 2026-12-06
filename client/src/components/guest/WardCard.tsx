import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Check } from "lucide-react-native";
import { Ward } from "../../data/mockWards";

interface WardCardProps {
  ward: Ward;
  isSelected: boolean;
  onSelect: (ward: Ward) => void;
}

export default function WardCard({ ward, isSelected, onSelect }: WardCardProps) {
  return (
    <Pressable
      style={[
        styles.card,
        isSelected && styles.cardSelected,
      ]}
      onPress={() => onSelect(ward)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isSelected }}
      accessibilityLabel={`Select ${ward.name}, ${ward.sectorName}`}
    >
      {/* Top Code & Radio / Checkmark Indicator */}
      <View style={styles.topRow}>
        <Text style={[styles.code, isSelected && styles.codeSelected]}>
          {ward.code}
        </Text>
        {isSelected ? (
          <View style={styles.checkedCircle}>
            <Check size={12} color="#ffffff" strokeWidth={3} />
          </View>
        ) : (
          <View style={styles.uncheckedCircle} />
        )}
      </View>

      {/* Ward Name */}
      <Text style={styles.name} numberOfLines={1}>
        {ward.name}
      </Text>

      {/* Sector Name */}
      <Text
        style={[styles.sector, isSelected && styles.sectorSelected]}
        numberOfLines={1}
      >
        {ward.sectorName}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#eae8e7",
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  cardSelected: {
    backgroundColor: "#dae2ff",
    borderColor: "#0040a1",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  code: {
    fontSize: 12,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.5,
  },
  codeSelected: {
    color: "#0040a1",
  },
  uncheckedCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#eae8e7",
  },
  checkedCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1b1c1c",
    marginBottom: 3,
  },
  sector: {
    fontSize: 12,
    color: "#737785",
    fontWeight: "500",
  },
  sectorSelected: {
    color: "#0040a1",
    fontWeight: "600",
  },
});
