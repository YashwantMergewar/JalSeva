import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import {
  Droplet,
  Clock,
  Gauge,
  GitBranch,
  Bell,
  AlertTriangle,
} from "lucide-react-native";
import { ScheduleItem } from "../../data/mockWaterSchedules";
import CivicStatusBadge from "./CivicStatusBadge";

interface ScheduleOverviewCardProps {
  schedule: ScheduleItem;
  onGetAlert: () => void;
  onPressCard?: () => void;
}

export default function ScheduleOverviewCard({
  schedule,
  onGetAlert,
  onPressCard,
}: ScheduleOverviewCardProps) {
  const isDelayed = schedule.status === "Delayed";

  return (
    <Pressable
      style={styles.cardContainer}
      onPress={onPressCard}
      disabled={!onPressCard}
    >
      {/* Top Blue Accent Stripe */}
      <View style={[styles.topStripe, isDelayed && styles.topStripeDelayed]} />

      <View style={styles.cardInner}>
        {/* Top Badges Row */}
        <View style={styles.topRow}>
          <View style={styles.todayBadge}>
            <Droplet size={13} color="#0040a1" strokeWidth={2.5} />
            <Text style={styles.todayBadgeText}>
              {schedule.dateKey === "2026-10-07" ? "TODAY'S SCHEDULE" : "DAILY SCHEDULE"}
            </Text>
          </View>

          {isDelayed ? (
            <CivicStatusBadge type="delayed" label="DELAYED" />
          ) : (
            <CivicStatusBadge type="scheduled" label="Scheduled" />
          )}
        </View>

        {/* Date Subtitle */}
        <Text style={styles.dateSubtitle}>{schedule.fullDate}</Text>

        {/* Big Time Release Box */}
        <View style={styles.releaseBox}>
          <Text style={styles.releaseCategory}>
            {schedule.supplyCategory || "MORNING WATER RELEASE"}
          </Text>

          <Text
            style={[styles.releaseTime, isDelayed && styles.releaseTimeDelayed]}
          >
            {schedule.startTime} – {schedule.endTime}
          </Text>

          <View style={styles.durationPill}>
            <Clock size={12} color="#006f63" strokeWidth={2.2} />
            <Text style={styles.durationText}>
              {schedule.duration} active distribution
            </Text>
          </View>

          {isDelayed && schedule.delayNotice && (
            <View style={styles.delayNoticeWrap}>
              <AlertTriangle size={12} color="#ba1a1a" strokeWidth={2.2} />
              <Text style={styles.delayNoticeText}>
                {schedule.delayNotice} from original slot
              </Text>
            </View>
          )}
        </View>

        {/* Metric Cards Row */}
        <View style={styles.metricsRow}>
          {/* Pressure Metric */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <Gauge size={14} color="#0040a1" strokeWidth={2} />
              <Text style={styles.metricLabel}>Pressure Level</Text>
            </View>
            <Text style={styles.metricValue}>
              {schedule.pressureLevel || "2.4 bar"}
            </Text>
            <Text style={styles.metricSub}>
              {schedule.pressureStatus || "Standard Municipal"}
            </Text>
          </View>

          {/* Primary Line Metric */}
          <View style={styles.metricCard}>
            <View style={styles.metricHeader}>
              <GitBranch size={14} color="#006b5f" strokeWidth={2} />
              <Text style={styles.metricLabel}>Primary Line</Text>
            </View>
            <Text style={styles.metricValue}>
              {schedule.primaryLine || "Feeder Line 2"}
            </Text>
            <Text style={styles.metricSub}>
              {schedule.lineType || "Gravity Main"}
            </Text>
          </View>
        </View>

        {/* Supply Alert Inner Card */}
        <View style={styles.alertCard}>
          <View style={styles.alertLeft}>
            <View style={styles.bellIconCircle}>
              <Bell size={18} color="#006f63" strokeWidth={2.2} />
            </View>
            <View style={styles.alertTextWrap}>
              <Text style={styles.alertTitle}>Supply Alert</Text>
              <Text style={styles.alertSubtitle} numberOfLines={1}>
                Notify 15 mins before release
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.getAlertBtn}
            onPress={onGetAlert}
            accessibilityRole="button"
            accessibilityLabel="Get supply alert notification"
          >
            <Bell size={14} color="#ffffff" strokeWidth={2.2} />
            <Text style={styles.getAlertBtnText}>Get Alert</Text>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#eae8e7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  topStripe: {
    height: 4,
    backgroundColor: "#0040a1",
  },
  topStripeDelayed: {
    backgroundColor: "#ba1a1a",
  },
  cardInner: {
    padding: 16,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  todayBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#dae2ff",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 6,
  },
  todayBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0040a1",
    letterSpacing: 0.4,
  },
  dateSubtitle: {
    fontSize: 13,
    color: "#737785",
    fontWeight: "500",
    marginBottom: 12,
  },
  releaseBox: {
    backgroundColor: "#f5f3f3",
    borderRadius: 12,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  releaseCategory: {
    fontSize: 11,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  releaseTime: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0040a1",
    letterSpacing: -0.5,
    marginBottom: 8,
    textAlign: "center",
  },
  releaseTimeDelayed: {
    color: "#0040a1",
  },
  durationPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#daf6f0",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 5,
  },
  durationText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#006f63",
  },
  delayNoticeWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
  },
  delayNoticeText: {
    fontSize: 11,
    color: "#ba1a1a",
    fontWeight: "600",
  },
  metricsRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: "#fbf9f8",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#eae8e7",
  },
  metricHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  metricLabel: {
    fontSize: 11,
    color: "#737785",
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1b1c1c",
  },
  metricSub: {
    fontSize: 10.5,
    color: "#737785",
    marginTop: 2,
  },
  alertCard: {
    backgroundColor: "#f5f3f3",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#eae8e7",
  },
  alertLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  bellIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#8df1e0",
    alignItems: "center",
    justifyContent: "center",
  },
  alertTextWrap: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  alertSubtitle: {
    fontSize: 11,
    color: "#737785",
  },
  getAlertBtn: {
    backgroundColor: "#0040a1",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  getAlertBtnText: {
    color: "#ffffff",
    fontSize: 12.5,
    fontWeight: "700",
  },
});
