import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CheckCircle2, Clock3, MapPin, Play, Calendar, AlertCircle } from "lucide-react-native";
import { getApiErrorMessage } from "../api/client";
import {
  PlumberDispatch,
  waterScheduleService,
} from "../services/waterSchedule.service";
import { subscribeToWaterEvents } from "../lib/socket";

export default function PlumberDispatchesScreen() {
  const [dispatches, setDispatches] = useState<PlumberDispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadDispatches = useCallback(async (showError: boolean) => {
    try {
      const result = await waterScheduleService.fetchPlumberDispatches();
      setDispatches(result);
    } catch (error) {
      if (showError) {
        Alert.alert("Unable to load dispatches", getApiErrorMessage(error));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDispatches(true);

    // Instant real-time updates via Socket.IO
    const unsubscribe = subscribeToWaterEvents((event) => {
      console.log(`[Socket.io PlumberScreen] Real-time event received: ${event}`);
      void loadDispatches(false);
    });

    return () => {
      unsubscribe();
    };
  }, [loadDispatches]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void loadDispatches(true);
  }, [loadDispatches]);

  const updateDispatch = async (dispatch: PlumberDispatch) => {
    setUpdatingId(dispatch.id);
    try {
      let updated: PlumberDispatch;
      if (dispatch.dispatchStatus === "PENDING") {
        updated = await waterScheduleService.startDispatch(dispatch.id);
      } else {
        updated = await waterScheduleService.completeDispatch(dispatch.id);
      }
      setDispatches((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (error) {
      Alert.alert("Unable to update dispatch", getApiErrorMessage(error));
    } finally {
      setUpdatingId(null);
    }
  };

  const isTodayDate = (dateStr: string) => {
    const now = new Date();
    const todayLocal = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const todayUtc = now.toISOString().split("T")[0];
    return dateStr === todayLocal || dateStr === todayUtc;
  };

  const hasEndTimePassed = (endTimeRaw?: string) => {
    if (!endTimeRaw) return true;
    return Date.now() >= new Date(endTimeRaw).getTime();
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Dispatches</Text>
        <Text style={styles.subtitle}>Assigned water-supply field tasks • Real-time synced</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0040a1" />
          <Text style={styles.muted}>Loading dispatches…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
        >
          {dispatches.length === 0 ? (
            <View style={styles.empty}>
              <CheckCircle2 size={42} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No dispatches assigned</Text>
              <Text style={styles.muted}>
                Field assignments for your ward will appear here once scheduled by the Engineer.
              </Text>
            </View>
          ) : (
            dispatches.map((dispatch) => {
              const isToday = isTodayDate(dispatch.schedule.scheduledDate);
              const endTimePassed = hasEndTimePassed(dispatch.schedule.endTimeRaw);

              const canStart = dispatch.dispatchStatus === "PENDING";
              const canComplete =
                dispatch.dispatchStatus === "DISPATCHED" ||
                dispatch.dispatchStatus === "IN_PROGRESS";

              // Plumber can only act on the scheduled date
              // And after starting, can only complete once the end time has passed
              let actionDisabledReason: string | null = null;
              if (!isToday) {
                actionDisabledReason = `Actions permitted on scheduled date (${dispatch.schedule.scheduledDate}) only.`;
              } else if (canComplete && !endTimePassed) {
                actionDisabledReason = `Water supply ongoing until ${dispatch.schedule.endTime}. You can complete once this time passes.`;
              }

              const isActionAllowed = !actionDisabledReason && (canStart || canComplete);
              const isUpdating = updatingId === dispatch.id;

              return (
                <View key={dispatch.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.wardIcon}>
                      <MapPin size={18} color="#0040a1" />
                    </View>
                    <View style={styles.cardHeading}>
                      <Text style={styles.wardName}>
                        {dispatch.schedule.wardName}
                      </Text>
                      <Text style={styles.area}>
                        {dispatch.schedule.wardDescription ||
                          dispatch.schedule.wardName}
                      </Text>
                    </View>
                    <Text style={styles.status}>
                      {dispatch.statusLabel}
                    </Text>
                  </View>

                  <View style={styles.scheduleInfo}>
                    <Clock3 size={15} color="#64748b" />
                    <Text style={styles.scheduleText}>
                      {dispatch.schedule.scheduledDate} ·{" "}
                      {dispatch.schedule.startTime}–{dispatch.schedule.endTime}
                    </Text>
                  </View>

                  {dispatch.remarks ? (
                    <Text style={styles.remarks}>{dispatch.remarks}</Text>
                  ) : null}

                  {/* Informational banner when action is restricted */}
                  {actionDisabledReason ? (
                    <View style={styles.restrictionNotice}>
                      <AlertCircle size={14} color="#b45309" />
                      <Text style={styles.restrictionText}>{actionDisabledReason}</Text>
                    </View>
                  ) : null}

                  {canStart || canComplete ? (
                    <Pressable
                      accessibilityRole="button"
                      disabled={updatingId !== null || !isActionAllowed}
                      style={[
                        styles.actionButton,
                        (!isActionAllowed || updatingId !== null) && styles.actionButtonDisabled,
                      ]}
                      onPress={() => void updateDispatch(dispatch)}
                    >
                      {isUpdating ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : canStart ? (
                        <Play size={16} color="#ffffff" />
                      ) : (
                        <CheckCircle2 size={16} color="#ffffff" />
                      )}
                      <Text style={styles.actionText}>
                        {canStart ? "Start dispatch" : "Complete dispatch"}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 18,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  title: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  subtitle: { marginTop: 4, fontSize: 13, color: "#64748b" },
  content: { padding: 16, gap: 12, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  muted: { fontSize: 13, color: "#64748b", textAlign: "center" },
  empty: {
    flex: 1,
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: "#334155" },
  card: {
    padding: 16,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 12,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  wardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#dbeafe",
  },
  cardHeading: { flex: 1 },
  wardName: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  area: { marginTop: 2, fontSize: 12, color: "#64748b" },
  status: {
    maxWidth: 95,
    fontSize: 11,
    fontWeight: "700",
    color: "#0369a1",
    textAlign: "right",
  },
  scheduleInfo: { flexDirection: "row", alignItems: "center", gap: 7 },
  scheduleText: { flex: 1, fontSize: 12, color: "#475569" },
  remarks: { fontSize: 12, color: "#64748b", lineHeight: 18 },
  restrictionNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  restrictionText: {
    flex: 1,
    fontSize: 12,
    color: "#92400e",
    fontWeight: "500",
  },
  actionButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#0040a1",
  },
  actionButtonDisabled: { opacity: 0.5, backgroundColor: "#64748b" },
  actionText: { color: "#ffffff", fontSize: 13, fontWeight: "700" },
});
