import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  MapPin,
  ArrowDown,
  AlertTriangle,
  FileText,
  Info,
  Lock,
  ArrowLeft,
  LayoutGrid,
  Phone,
} from "lucide-react-native";

import GuestHeader from "../components/guest/GuestHeader";
import CivicStatusBadge from "../components/guest/CivicStatusBadge";

import { getWardById, Ward } from "../data/mockWards";
import { MOCK_WARD_SCHEDULES, ScheduleItem } from "../data/mockWaterSchedules";

export default function ScheduleDetailScreen() {
  const router = useRouter();
  const { wardId, scheduleId } = useLocalSearchParams<{
    wardId: string;
    scheduleId: string;
  }>();

  const [ward, setWard] = useState<Ward | undefined>(undefined);
  const [schedule, setSchedule] = useState<ScheduleItem | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const resolvedWardId = wardId ?? "5";
    let isMounted = true;
    setIsLoading(true);

    import("../services/waterScheduleService").then(({ waterScheduleService }) => {
      waterScheduleService.getScheduleDetail(resolvedWardId, scheduleId ?? "").then((result) => {
        if (!isMounted) return;
        if (result) {
          setWard(result.ward);
          setSchedule(result.schedule);
        }
        setIsLoading(false);
      });
    });

    return () => {
      isMounted = false;
    };
  }, [wardId, scheduleId]);

  const handleBackToOverview = useCallback(() => {
    router.push({
      pathname: "/(tabs)/water-schedule/[wardId]",
      params: { wardId: wardId ?? "1" },
    } as any);
  }, [wardId, router]);

  const handleViewOtherWards = useCallback(() => {
    router.push("/(tabs)/water-schedule/select-ward" as any);
  }, [router]);

  if (isLoading || !ward || !schedule) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <GuestHeader title="Water Supply Schedule" showBack />
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Loading schedule details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isRescheduled = schedule.isRescheduled;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GuestHeader title="Water Supply Schedule" showBack />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Dept Header Strip ── */}
        <View style={styles.deptStrip}>
          <Text style={styles.deptStripText}>
            PUBLIC UTILITIES DEPT • JAL SEVA
          </Text>
          <CivicStatusBadge type="read-only" label="Guest View" />
        </View>

        {/* ── Schedule Updated Alert Card (only if rescheduled) ── */}
        {isRescheduled && (
          <View style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <View style={styles.alertIconWrap}>
                <AlertTriangle size={18} color="#ba1a1a" strokeWidth={2.5} />
              </View>
              <View style={styles.alertTitleWrap}>
                <Text style={styles.alertTitle}>Schedule Updated</Text>
                <Text style={styles.alertSubtitle} numberOfLines={2}>
                  {ward.name} water supply timing has been changed for today.
                </Text>
              </View>
              <CivicStatusBadge type="delayed" label="DELAYED" />
            </View>

            {schedule.bulletinTime && (
              <Text style={styles.bulletinTime}>{schedule.bulletinTime}</Text>
            )}
          </View>
        )}

        {/* ── Ward Line Card ── */}
        <View style={styles.infoCard}>
          <View style={styles.infoCardLeft}>
            <MapPin size={16} color="#424654" strokeWidth={2} />
            <View>
              <Text style={styles.infoCardLabel}>{ward.name} Supply Line</Text>
              <Text style={styles.infoCardSubLabel}>Daily Morning Municipal Run</Text>
            </View>
          </View>
          <CivicStatusBadge type="read-only" label="Read-Only" />
        </View>

        {/* ── Schedule Slot Section ── */}
        <View style={styles.slotSection}>
          <Text style={styles.slotSectionLabel}>SCHEDULED SLOT</Text>

          {isRescheduled ? (
            <>
              {/* Original Time Strikethrough */}
              <View style={styles.originalSlotRow}>
                <Text style={styles.originalSlotTime}>
                  {schedule.originalStartTime} – {schedule.originalEndTime}
                </Text>
                <CivicStatusBadge type="read-only" label="Deferred" />
              </View>

              {/* Downward arrow */}
              <View style={styles.arrowWrap}>
                <ArrowDown size={20} color="#737785" strokeWidth={2} />
              </View>

              {/* Revised Supply Slot — Big Blue Box */}
              <View style={styles.revisedSlotBox}>
                <View style={styles.revisedSlotTopRow}>
                  <Text style={styles.revisedSlotLabel}>
                    REVISED WATER SUPPLY SLOT
                  </Text>
                  {schedule.delayNotice && (
                    <CivicStatusBadge type="adjusted" label={schedule.delayNotice} />
                  )}
                </View>

                <Text style={styles.revisedSlotTime}>
                  {schedule.startTime} – {schedule.endTime}
                </Text>

                <Text style={styles.revisedDuration}>
                  Estimated supply period: {schedule.duration}
                </Text>
              </View>
            </>
          ) : (
            /* Normal non-rescheduled slot */
            <View style={styles.normalSlotBox}>
              <Text style={styles.normalSlotTime}>
                {schedule.startTime} – {schedule.endTime}
              </Text>
              <Text style={styles.normalDuration}>
                Duration: {schedule.duration}
              </Text>
            </View>
          )}
        </View>

        {/* ── Official Reason (only if rescheduled) ── */}
        {isRescheduled && schedule.reason && (
          <View style={styles.reasonCard}>
            <View style={styles.reasonHeader}>
              <FileText size={18} color="#1b1c1c" strokeWidth={2} />
              <Text style={styles.reasonTitle}>Official Reason</Text>
            </View>
            <Text style={styles.reasonBody}>{schedule.reason}</Text>
          </View>
        )}

        {/* ── Impacted Area ── */}
        {isRescheduled && (
          <View style={styles.impactedCard}>
            <View style={styles.impactedHeader}>
              <MapPin size={18} color="#1b1c1c" strokeWidth={2} />
              <Text style={styles.impactedTitle}>Impacted Area</Text>
            </View>
            <Text style={styles.impactedArea}>
              {schedule.impactedSubLocalities || ward.fullName}
            </Text>

            {schedule.impactedChips && schedule.impactedChips.length > 0 && (
              <View style={styles.chipsRow}>
                {schedule.impactedChips.map((chip, idx) => (
                  <View key={idx} style={styles.chip}>
                    <Text style={styles.chipText}>{chip}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ── Citizen Advisory ── */}
        <View style={styles.citizenAdvisoryCard}>
          <View style={styles.citizenAdvisoryHeader}>
            <Info size={18} color="#0040a1" strokeWidth={2} />
            <Text style={styles.citizenAdvisoryTitle}>Citizen Advisory</Text>
          </View>
          <Text style={styles.citizenAdvisoryBody}>
            {isRescheduled
              ? "Water supply timing has been updated. Please check the revised schedule before planning water usage. Keep containers ready at the revised time."
              : "Water supply is as per regular municipal schedule. Check regularly for any updates to your ward's distribution timing."}
          </Text>
        </View>

        {/* ── Read-Only Notice ── */}
        <View style={styles.readOnlyNotice}>
          <Lock size={13} color="#737785" strokeWidth={2} />
          <Text style={styles.readOnlyText}>
            Public Notice Only • Citizen self-rescheduling is restricted for municipal lines.
          </Text>
        </View>

        {/* ── Navigation Buttons ── */}
        <Pressable
          style={styles.backToOverviewBtn}
          onPress={handleBackToOverview}
          accessibilityRole="button"
          accessibilityLabel="Back to Schedule Overview"
        >
          <ArrowLeft size={18} color="#0040a1" strokeWidth={2.2} />
          <Text style={styles.backToOverviewText}>Back to Schedule Overview</Text>
        </Pressable>

        <Pressable
          style={styles.viewOtherWardsBtn}
          onPress={handleViewOtherWards}
          accessibilityRole="button"
          accessibilityLabel="View Other Wards"
        >
          <LayoutGrid size={18} color="#424654" strokeWidth={2} />
          <Text style={styles.viewOtherWardsText}>View Other Wards</Text>
        </Pressable>

        {/* ── Toll-Free Contact Footer ── */}
        <View style={styles.contactFooter}>
          <View style={styles.contactFooterLeft}>
            <Phone size={15} color="#006b5f" strokeWidth={2} />
            <View>
              <Text style={styles.contactFooterLabel}>Toll-Free Control Room: 1916</Text>
              <Text style={styles.contactFooterSub}>
                Jal Seva Citizen Portal • Department of Drinking Water & Sanitation
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.bottomPadding} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fbf9f8",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  loadingWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    fontSize: 15,
    color: "#737785",
  },

  // Dept Strip
  deptStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  deptStripText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.4,
  },

  // Alert Card (rescheduled)
  alertCard: {
    backgroundColor: "#fff5f5",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: "#ffdad6",
    marginBottom: 14,
  },
  alertHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 6,
  },
  alertIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#ffdad6",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  alertTitleWrap: {
    flex: 1,
  },
  alertTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#93000a",
  },
  alertSubtitle: {
    fontSize: 12.5,
    color: "#5c2222",
    lineHeight: 18,
    marginTop: 2,
  },
  bulletinTime: {
    fontSize: 11.5,
    color: "#737785",
    fontStyle: "italic",
    marginTop: 4,
  },

  // Info card (ward line)
  infoCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#eae8e7",
    marginBottom: 14,
    gap: 10,
  },
  infoCardLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  infoCardLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  infoCardSubLabel: {
    fontSize: 11,
    color: "#737785",
    marginTop: 1,
  },

  // Slot Section
  slotSection: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#eae8e7",
    marginBottom: 14,
  },
  slotSectionLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  originalSlotRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  originalSlotTime: {
    fontSize: 18,
    color: "#737785",
    fontWeight: "600",
    textDecorationLine: "line-through",
  },
  arrowWrap: {
    alignItems: "center",
    marginBottom: 8,
  },
  revisedSlotBox: {
    backgroundColor: "#0040a1",
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  revisedSlotTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  revisedSlotLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255,255,255,0.75)",
    letterSpacing: 0.5,
  },
  revisedSlotTime: {
    fontSize: 24,
    fontWeight: "800",
    color: "#ffffff",
    marginBottom: 6,
    textAlign: "center",
  },
  revisedDuration: {
    fontSize: 11.5,
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
  },
  normalSlotBox: {
    backgroundColor: "#f5f3f3",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  normalSlotTime: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0040a1",
    marginBottom: 4,
  },
  normalDuration: {
    fontSize: 13,
    color: "#737785",
  },

  // Official Reason
  reasonCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#eae8e7",
    marginBottom: 14,
  },
  reasonHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  reasonTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  reasonBody: {
    fontSize: 14,
    color: "#424654",
    lineHeight: 21,
  },

  // Impacted Area
  impactedCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#eae8e7",
    marginBottom: 14,
  },
  impactedHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  impactedTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  impactedArea: {
    fontSize: 13.5,
    color: "#424654",
    lineHeight: 20,
    marginBottom: 10,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    backgroundColor: "#eae8e7",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#424654",
  },

  // Citizen Advisory
  citizenAdvisoryCard: {
    backgroundColor: "#f0eded",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e4e2e1",
    marginBottom: 10,
  },
  citizenAdvisoryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  citizenAdvisoryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  citizenAdvisoryBody: {
    fontSize: 13.5,
    color: "#424654",
    lineHeight: 21,
  },

  // Read-Only Notice
  readOnlyNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    paddingHorizontal: 4,
    marginBottom: 20,
  },
  readOnlyText: {
    fontSize: 11.5,
    color: "#737785",
    lineHeight: 16,
    flex: 1,
  },

  // Navigation Buttons
  backToOverviewBtn: {
    height: 50,
    backgroundColor: "#0040a1",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
    shadowColor: "#0040a1",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  backToOverviewText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  viewOtherWardsBtn: {
    height: 50,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#eae8e7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  viewOtherWardsText: {
    color: "#424654",
    fontSize: 15,
    fontWeight: "700",
  },

  // Contact Footer
  contactFooter: {
    backgroundColor: "#f5f3f3",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  contactFooterLeft: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  contactFooterLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  contactFooterSub: {
    fontSize: 11.5,
    color: "#737785",
    marginTop: 2,
    lineHeight: 16,
  },

  bottomPadding: {
    height: 8,
  },
});
