import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Clock, ChevronRight } from "lucide-react-native";
import { ScheduleItem } from "../../data/mockWaterSchedules";
import CivicStatusBadge from "./CivicStatusBadge";

interface UpcomingScheduleRowProps {
  schedule: ScheduleItem;
  onPress?: (schedule: ScheduleItem) => void;
}

export default function UpcomingScheduleRow({
  schedule,
  onPress,
}: UpcomingScheduleRowProps) {
  const isDelayed = schedule.status === "Delayed";
  const isRescheduled = schedule.isRescheduled;

  const handlePress = () => {
    if (onPress) onPress(schedule);
  };

  return (
    <Pressable
      style={[styles.row, isDelayed && styles.rowDelayed]}
      onPress={handlePress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${schedule.fullDate}, ${schedule.startTime} to ${schedule.endTime}, ${schedule.status}`}
    >
      {/* Left: Day Box */}
      <View style={[styles.dayBox, isDelayed && styles.dayBoxDelayed]}>
        <Text style={[styles.dayAbbr, isDelayed && styles.dayAbbrDelayed]}>
          {schedule.dayOfWeek.substring(0, 3).toUpperCase()}
        </Text>
        <Text style={[styles.dayDate, isDelayed && styles.dayDateDelayed]}>
          {schedule.dateDisplay}
        </Text>
      </View>

      {/* Middle: Detail */}
      <View style={styles.middleCol}>
        <Text style={styles.supplyTag} numberOfLines={1}>
          {schedule.supplyTag || "Regular Supply"}
        </Text>
        <View style={styles.timeRow}>
          <Clock size={13} color={isDelayed ? "#ba1a1a" : "#0040a1"} strokeWidth={2} />
          <Text style={[styles.timeText, isDelayed && styles.timeTextDelayed]}>
            {schedule.startTime} – {schedule.endTime}
          </Text>
          <Text style={styles.duration}>• {schedule.duration}</Text>
        </View>
      </View>

      {/* Right: Status Badge */}
      <View style={styles.rightCol}>
        {isDelayed ? (
          <CivicStatusBadge type="delayed" label="DELAYED" />
        ) : schedule.supplyTag === "Weekend Adjustment" ? (
          <CivicStatusBadge type="weekend" label="Scheduled" />
        ) : (
          <CivicStatusBadge type="scheduled" label="Scheduled" />
        )}
        {onPress && (
          <ChevronRight size={14} color="#737785" strokeWidth={2} style={styles.chevron} />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#eae8e7",
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
    gap: 12,
  },
  rowDelayed: {
    borderColor: "#ffdad6",
    backgroundColor: "#fff5f5",
  },
  dayBox: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: "#dae2ff",
    alignItems: "center",
    justifyContent: "center",
  },
  dayBoxDelayed: {
    backgroundColor: "#ffdad6",
  },
  dayAbbr: {
    fontSize: 10,
    fontWeight: "800",
    color: "#0040a1",
    letterSpacing: 0.5,
  },
  dayAbbrDelayed: {
    color: "#ba1a1a",
  },
  dayDate: {
    fontSize: 11.5,
    fontWeight: "700",
    color: "#0040a1",
    marginTop: 1,
  },
  dayDateDelayed: {
    color: "#ba1a1a",
  },
  middleCol: {
    flex: 1,
  },
  supplyTag: {
    fontSize: 11,
    color: "#737785",
    fontWeight: "600",
    marginBottom: 3,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  timeText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  timeTextDelayed: {
    color: "#ba1a1a",
  },
  duration: {
    fontSize: 12,
    color: "#737785",
    fontWeight: "500",
  },
  rightCol: {
    alignItems: "flex-end",
    gap: 6,
  },
  chevron: {
    marginTop: 2,
  },
});
