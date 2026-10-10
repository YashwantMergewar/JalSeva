import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  MapPin,
  ChevronRight,
  Calendar,
  ArrowRight,
} from "lucide-react-native";

import GuestHeader from "../components/guest/GuestHeader";
import WeeklyDateSelector from "../components/guest/WeeklyDateSelector";
import ScheduleOverviewCard from "../components/guest/ScheduleOverviewCard";
import UpcomingScheduleRow from "../components/guest/UpcomingScheduleRow";
import AdvisoryCard from "../components/guest/AdvisoryCard";
import CivicStatusBadge from "../components/guest/CivicStatusBadge";

import { getWardById, Ward } from "../data/mockWards";
import {
  CALENDAR_DAYS,
  MOCK_WARD_SCHEDULES,
  ScheduleItem,
} from "../data/mockWaterSchedules";

const TODAY_KEY = "2026-10-07";

export default function WardScheduleOverviewScreen() {
  const router = useRouter();
  const { wardId } = useLocalSearchParams<{ wardId: string }>();

  const resolvedWardId = wardId ?? "1";

  const [ward, setWard] = useState<Ward | undefined>(undefined);
  const [selectedDateKey, setSelectedDateKey] = useState(TODAY_KEY);
  const [selectedSchedule, setSelectedSchedule] = useState<ScheduleItem | undefined>(undefined);
  const [upcomingSchedules, setUpcomingSchedules] = useState<ScheduleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const foundWard = getWardById(resolvedWardId);
    setWard(foundWard);

    const group = MOCK_WARD_SCHEDULES.find(
      (g) => g.wardId === String(resolvedWardId)
    );
    const schedules = group?.schedules ?? [];

    const todaySchedule = schedules.find((s) => s.dateKey === selectedDateKey);
    setSelectedSchedule(todaySchedule || schedules[0]);

    const upcoming = schedules.filter((s) => s.dateKey !== TODAY_KEY);
    setUpcomingSchedules(upcoming);
    setIsLoading(false);
  }, [resolvedWardId]);

  useEffect(() => {
    const group = MOCK_WARD_SCHEDULES.find(
      (g) => g.wardId === String(resolvedWardId)
    );
    const schedules = group?.schedules ?? [];
    const schedule = schedules.find((s) => s.dateKey === selectedDateKey);
    setSelectedSchedule(schedule || schedules[0]);
  }, [selectedDateKey, resolvedWardId]);

  const handleSelectDate = useCallback((dateKey: string) => {
    setSelectedDateKey(dateKey);
  }, []);

  const handleGetAlert = useCallback(() => {
    Alert.alert(
      "SMS Alert",
      "Login to Jal Seva to enable supply alerts 15 minutes before water release.",
      [
        { text: "Login", onPress: () => router.push("/login") },
        { text: "Cancel", style: "cancel" },
      ]
    );
  }, [router]);

  const handleViewDetail = useCallback(() => {
    if (!selectedSchedule) return;
    router.push({
      pathname: "/(tabs)/water-schedule/[wardId]/[scheduleId]",
      params: {
        wardId: resolvedWardId,
        scheduleId: selectedSchedule.id,
      },
    } as any);
  }, [selectedSchedule, resolvedWardId, router]);

  const handleUpcomingPress = useCallback(
    (schedule: ScheduleItem) => {
      router.push({
        pathname: "/(tabs)/water-schedule/[wardId]/[scheduleId]",
        params: {
          wardId: resolvedWardId,
          scheduleId: schedule.id,
        },
      } as any);
    },
    [resolvedWardId, router]
  );

  const handleChangeWard = useCallback(() => {
    router.push({
      pathname: "/(tabs)/water-schedule/select-ward",
      params: { selectedWardId: resolvedWardId },
    } as any);
  }, [resolvedWardId, router]);

  if (isLoading || !ward) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <GuestHeader title="Water Supply Schedule" showBack />
        <View style={styles.loadingWrap}>
          <Text style={styles.loadingText}>Loading water schedule...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GuestHeader title="Water Supply Schedule" showBack />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Public Access Banner ── */}
        <View style={styles.publicAccessBanner}>
          <Text style={styles.publicAccessText}>
            Viewing public distribution roster as Guest Citizen
          </Text>
          <CivicStatusBadge type="public-access" label="PUBLIC ACCESS" />
        </View>

        {/* ── Assigned Distribution Sector ── */}
        <View style={styles.sectorCard}>
          <View style={styles.sectorLeft}>
            <View style={styles.sectorIconWrap}>
              <MapPin size={18} color="#0040a1" strokeWidth={2.2} />
            </View>
            <View style={styles.sectorTextWrap}>
              <Text style={styles.sectorLabel}>ASSIGNED DISTRIBUTION WARD</Text>
              <Text style={styles.sectorWardName} numberOfLines={1}>
                {ward.name}
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.changeWardBtn}
            onPress={handleChangeWard}
            accessibilityRole="button"
            accessibilityLabel="Change ward"
          >
            <Text style={styles.changeWardBtnText}>Change</Text>
            <ChevronRight size={13} color="#0040a1" strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* ── Weekly Supply Calendar Header ── */}
        <View style={styles.calendarHeader}>
          <View style={styles.calendarHeaderLeft}>
            <Calendar size={15} color="#424654" strokeWidth={2} />
            <Text style={styles.calendarHeaderText}>Weekly Supply Calendar</Text>
          </View>
        </View>

        {/* ── Horizontal Date Selector ── */}
        <WeeklyDateSelector
          days={CALENDAR_DAYS}
          selectedDateKey={selectedDateKey}
          onSelectDate={handleSelectDate}
        />

        <View style={styles.spacer16} />

        {/* ── Today's Schedule Card ── */}
        {selectedSchedule ? (
          <ScheduleOverviewCard
            schedule={selectedSchedule}
            onGetAlert={handleGetAlert}
            onPressCard={selectedSchedule.isRescheduled ? handleViewDetail : undefined}
          />
        ) : (
          <View style={styles.emptyScheduleBox}>
            <Text style={styles.emptyScheduleText}>No schedule available for this date.</Text>
          </View>
        )}

        <View style={styles.spacer16} />

        {/* ── Upcoming Schedule ── */}
        {upcomingSchedules.length > 0 && (
          <>
            <View style={styles.upcomingHeader}>
              <Text style={styles.upcomingTitle}>Upcoming Schedule</Text>
              <View style={styles.officialGridBadge}>
                <Text style={styles.officialGridText}>Official Municipal Grid</Text>
              </View>
            </View>

            {upcomingSchedules.slice(0, 5).map((s) => (
              <UpcomingScheduleRow
                key={s.id}
                schedule={s}
                onPress={s.isRescheduled ? handleUpcomingPress : undefined}
              />
            ))}
          </>
        )}

        {/* ── View Detailed Municipal Schedule Link ── */}
        <Pressable
          style={styles.detailedLink}
          onPress={handleViewDetail}
          accessibilityRole="button"
          accessibilityLabel="View detailed municipal schedule"
        >
          <Text style={styles.detailedLinkText}>
            View Detailed Municipal Schedule
          </Text>
          <ArrowRight size={16} color="#0040a1" strokeWidth={2.2} />
        </Pressable>

        <View style={styles.spacer16} />

        {/* ── Citizen Advisory ── */}
        <AdvisoryCard
          title="Citizen Advisory"
          body="Schedules are subject to maintenance or operational updates. Check regularly or verify through your local Jal Seva Kendra."
          helpline="1916"
        />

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
  publicAccessBanner: {
    backgroundColor: "#f0eded",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  publicAccessText: {
    fontSize: 12,
    color: "#424654",
    fontWeight: "500",
    flex: 1,
    marginRight: 8,
  },
  sectorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#eae8e7",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  sectorIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#dae2ff",
    alignItems: "center",
    justifyContent: "center",
  },
  sectorTextWrap: {
    flex: 1,
  },
  sectorLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.5,
  },
  sectorWardName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1b1c1c",
    marginTop: 1,
  },
  changeWardBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#dae2ff",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 3,
  },
  changeWardBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0040a1",
  },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  calendarHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  calendarHeaderText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  spacer16: {
    height: 16,
  },
  emptyScheduleBox: {
    backgroundColor: "#f5f3f3",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  emptyScheduleText: {
    fontSize: 14,
    color: "#737785",
    fontWeight: "500",
  },
  upcomingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  upcomingTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1b1c1c",
    letterSpacing: -0.2,
  },
  officialGridBadge: {
    backgroundColor: "#eae8e7",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  officialGridText: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#424654",
  },
  detailedLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#eae8e7",
    borderBottomWidth: 1,
    borderBottomColor: "#eae8e7",
    marginBottom: 0,
  },
  detailedLinkText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0040a1",
  },
  bottomPadding: {
    height: 8,
  },
});
