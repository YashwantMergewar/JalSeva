import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Globe } from "lucide-react-native";

import GuestHeader from "../components/guest/GuestHeader";
import WaterInfoCard from "../components/guest/WaterInfoCard";
import CitizenServiceDeskCard from "../components/guest/CitizenServiceDeskCard";
import BrowseWardsCard from "../components/guest/BrowseWardsCard";
import AdvisoryCard from "../components/guest/AdvisoryCard";
import EmergencyContactCard from "../components/guest/EmergencyContactCard";

import { Ward, MUNICIPAL_WARDS } from "../data/mockWards";
import { ScheduleItem } from "../data/mockWaterSchedules";
import { waterScheduleService } from "../services/waterScheduleService";
import { subscribeToWaterEvents } from "../lib/socket";

export default function GuestWaterScheduleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selectedWard, setSelectedWard] = useState<Ward>(MUNICIPAL_WARDS[0]!);
  const [todaySchedule, setTodaySchedule] = useState<ScheduleItem | undefined>(undefined);

  const loadSchedule = React.useCallback(async () => {
    try {
      const overview = await waterScheduleService.getWardScheduleOverview(selectedWard.id);
      setTodaySchedule(overview?.todaySchedule || overview?.selectedSchedule || undefined);
    } catch {
      setTodaySchedule(undefined);
    }
  }, [selectedWard]);

  useEffect(() => {
    loadSchedule();

    const unsubscribe = subscribeToWaterEvents(() => {
      loadSchedule();
    });

    return () => {
      unsubscribe();
    };
  }, [loadSchedule]);

  const handleSelectWard = (ward: Ward) => {
    setSelectedWard(ward);
  };

  const handleViewFullSchedule = () => {
    router.push({
      pathname: "/(tabs)/water-schedule/[wardId]",
      params: { wardId: selectedWard.id },
    } as any);
  };

  const handleBrowseWards = () => {
    router.push("/(tabs)/water-schedule/select-ward" as any);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GuestHeader title="Water Supply Schedule" showBack={false} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 80 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Network Status Strip ── */}
        <View style={styles.statusStrip}>
          <View style={styles.statusStripLeft}>
            <Globe size={13} color="#737785" strokeWidth={2} />
            <Text style={styles.statusStripText}>
              Jal Board Portal • Public Water Supply
            </Text>
          </View>
          <View style={styles.networkDot} />
          <Text style={styles.networkLabel}>Network Active</Text>
        </View>

        {/* ── Page Title & Subtitle ── */}
        <View style={styles.pageTitleWrap}>
          <Text style={styles.pageTitle}>Water Supply Schedule</Text>
          <Text style={styles.pageSubtitle}>
            Check the water supply timings for your ward.
          </Text>
        </View>

        {/* ── Daily Water Supply Info Card (big blue card) ── */}
        <WaterInfoCard />

        <View style={styles.sectionSpacer} />

        {/* ── Citizen Service Desk ── */}
        <CitizenServiceDeskCard
          selectedWard={selectedWard}
          onSelectWard={handleSelectWard}
          todaySchedule={todaySchedule}
          onViewFullSchedule={handleViewFullSchedule}
        />

        <View style={styles.sectionSpacer} />

        {/* ── Browse All 15 Wards ── */}
        <BrowseWardsCard onPress={handleBrowseWards} />

        <View style={styles.sectionSpacer} />

        {/* ── Municipal Operating Advisory ── */}
        <AdvisoryCard
          title="Municipal Operating Advisory"
          body="Schedules may be changed by the Water Department when required due to pipeline maintenance or seasonal rationing. Citizen alerts will be posted in advance."
        />

        <View style={styles.sectionSpacer} />

        {/* ── Emergency Contact ── */}
        <EmergencyContactCard number="1916" label="PIPELINE BURST • WATER QUALITY DESK" />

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
    paddingTop: 8,
    paddingBottom: 32,
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    flexWrap: "wrap",
    gap: 6,
  },
  statusStripLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusStripText: {
    fontSize: 11,
    color: "#737785",
    fontWeight: "500",
  },
  networkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#006b5f",
  },
  networkLabel: {
    fontSize: 11,
    color: "#006b5f",
    fontWeight: "600",
  },
  pageTitleWrap: {
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1b1c1c",
    letterSpacing: -0.5,
  },
  pageSubtitle: {
    fontSize: 15,
    color: "#424654",
    marginTop: 4,
    lineHeight: 21,
  },
  sectionSpacer: {
    height: 16,
  },
  bottomPadding: {
    height: 8,
  },
});
