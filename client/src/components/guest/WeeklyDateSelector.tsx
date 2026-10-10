import React from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { CalendarDay } from "../../data/mockWaterSchedules";

interface WeeklyDateSelectorProps {
  days: CalendarDay[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
}

export default function WeeklyDateSelector({
  days,
  selectedDateKey,
  onSelectDate,
}: WeeklyDateSelectorProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {days.map((item) => {
        const isSelected = item.dateKey === selectedDateKey;
        return (
          <Pressable
            key={item.dateKey}
            style={[styles.dateCard, isSelected && styles.dateCardSelected]}
            onPress={() => onSelectDate(item.dateKey)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${item.dayLabel}, ${item.dateDisplay}`}
          >
            <Text
              style={[
                styles.dayLabel,
                isSelected && styles.dayLabelSelected,
              ]}
            >
              {item.dayLabel}
            </Text>
            <Text
              style={[
                styles.dateDisplay,
                isSelected && styles.dateDisplaySelected,
              ]}
            >
              {item.dateDisplay}
            </Text>
            {isSelected ? <View style={styles.selectedDot} /> : <View style={styles.dotPlaceholder} />}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingVertical: 4,
    gap: 8,
  },
  dateCard: {
    width: 68,
    height: 74,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#eae8e7",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  dateCardSelected: {
    backgroundColor: "#0040a1",
    borderColor: "#0040a1",
    shadowColor: "#0040a1",
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  dayLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#737785",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  dayLabelSelected: {
    color: "#ffffff",
  },
  dateDisplay: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1b1c1c",
    marginTop: 2,
    marginBottom: 2,
  },
  dateDisplaySelected: {
    color: "#ffffff",
  },
  selectedDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#ffffff",
    marginTop: 2,
  },
  dotPlaceholder: {
    width: 4,
    height: 4,
    marginTop: 2,
  },
});
