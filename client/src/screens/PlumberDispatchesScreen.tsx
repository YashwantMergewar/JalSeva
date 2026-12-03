import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CheckCircle2,
  Clock3,
  MapPin,
  Play,
  Calendar,
  AlertCircle,
  Filter,
  Check,
  ChevronRight,
  Info,
  Bell,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { getApiErrorMessage } from "../api/client";
import {
  PlumberDispatch,
  PlumberCalendarDay,
  waterScheduleService,
} from "../services/waterSchedule.service";
import { subscribeToWaterEvents } from "../lib/socket";

export default function PlumberDispatchesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [dispatches, setDispatches] = useState<PlumberDispatch[]>([]);
  const [calendarDays, setCalendarDays] = useState<PlumberCalendarDay[]>([]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"today" | "upcoming" | "history">("today");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(Date.now());

  // Completion modal state
  const [completingDispatch, setCompletingDispatch] = useState<PlumberDispatch | null>(null);
  const [completionRemarks, setCompletionRemarks] = useState("");

  const getTodayIso = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  };

  const isTodayDate = (dateStr: string) => {
    const today = getTodayIso();
    const cleanDate = dateStr.split("T")[0] ?? "";
    return cleanDate === today;
  };

  const loadDispatches = useCallback(async (showError: boolean) => {
    try {
      const todayIso = getTodayIso();
      const [calDays, taskList] = await Promise.all([
        waterScheduleService.fetchPlumberCalendarDates(),
        waterScheduleService.fetchPlumberDispatches({
          date: selectedDateKey || (activeTab === "today" ? todayIso : undefined),
          scope: selectedDateKey ? undefined : activeTab,
        }),
      ]);

      setCalendarDays(calDays);
      setDispatches(taskList);
    } catch (error) {
      if (showError) {
        Alert.alert("Unable to load dispatches", getApiErrorMessage(error));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDateKey, activeTab]);

  useEffect(() => {
    void loadDispatches(true);

    // Keep clock updated every 15s to automatically enable buttons as schedule times arrive
    const clockTimer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 15000);

    // Instant real-time updates via Socket.IO
    const unsubscribe = subscribeToWaterEvents((event) => {
      console.log(`[Socket.io PlumberScreen] Real-time event received: ${event}`);
      void loadDispatches(false);
    });

    return () => {
      clearInterval(clockTimer);
      unsubscribe();
    };
  }, [loadDispatches]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void loadDispatches(true);
  }, [loadDispatches]);

  // Handle Start Dispatch (PENDING -> DISPATCHED)
  const handleStartDispatch = async (dispatch: PlumberDispatch) => {
    setUpdatingId(dispatch.id);
    try {
      const updated = await waterScheduleService.startDispatch(dispatch.id, {
        remarks: "Field distribution started by Plumber",
      });

      setDispatches((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );
      Alert.alert("Dispatch Started", `Water supply dispatch initiated for ${dispatch.schedule.wardName}.`);
    } catch (error) {
      Alert.alert("Unable to start dispatch", getApiErrorMessage(error));
    } finally {
      setUpdatingId(null);
    }
  };

  // Open modal to confirm completion
  const handleOpenCompleteModal = (dispatch: PlumberDispatch) => {
    setCompletingDispatch(dispatch);
    setCompletionRemarks("Distribution concluded normally and valves secured.");
  };

  // Confirm Complete Dispatch (DISPATCHED/IN_PROGRESS -> COMPLETED)
  const handleConfirmComplete = async () => {
    if (!completingDispatch) return;
    setUpdatingId(completingDispatch.id);
    try {
      const updated = await waterScheduleService.completeDispatch(completingDispatch.id, {
        remarks: completionRemarks.trim() || undefined,
      });

      setDispatches((current) =>
        current.map((item) => (item.id === updated.id ? updated : item))
      );

      Alert.alert(
        "Dispatch Completed",
        `Field dispatch confirmed as COMPLETED for ${completingDispatch.schedule.wardName}.`
      );
      setCompletingDispatch(null);
      setCompletionRemarks("");
    } catch (error) {
      Alert.alert("Unable to complete dispatch", getApiErrorMessage(error));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSelectCalendarDate = (dateKey: string) => {
    if (selectedDateKey === dateKey) {
      // Toggle off date selection to return to tab filter
      setSelectedDateKey("");
    } else {
      setSelectedDateKey(dateKey);
    }
  };

  // Filtered dispatches based on active tab when no specific date is selected
  const displayedDispatches = dispatches.filter((d) => {
    if (selectedDateKey) return true; // Already filtered by date in API
    if (activeTab === "today") {
      return isTodayDate(d.schedule.scheduledDate) && d.dispatchStatus !== "CANCELLED";
    }
    if (activeTab === "upcoming") {
      return !isTodayDate(d.schedule.scheduledDate) && d.dispatchStatus !== "COMPLETED" && d.dispatchStatus !== "CANCELLED";
    }
    if (activeTab === "history") {
      return d.dispatchStatus === "COMPLETED" || d.dispatchStatus === "CANCELLED";
    }
    return true;
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Field Dispatches</Text>
            <Text style={styles.subtitle}>
              Assigned ward tasks • Confirmed explicitly by Plumber
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/(employee)/notifications" as any)}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: "#eff6ff",
              alignItems: "center",
              justifyContent: "center",
            }}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Bell size={20} color="#0040a1" strokeWidth={2} />
          </Pressable>
        </View>
      </View>

      {/* ── Calendar Date Selector Strip ── */}
      <View style={styles.calendarStripContainer}>
        <View style={styles.calendarStripHeader}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Calendar size={15} color="#0040a1" />
            <Text style={styles.calendarStripTitle}>Operational Calendar</Text>
          </View>
          {selectedDateKey ? (
            <Pressable onPress={() => setSelectedDateKey("")}>
              <Text style={styles.clearDateFilterText}>Clear Date Filter</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.calendarScrollContent}
        >
          {calendarDays.map((item) => {
            const isSelected = item.dateKey === selectedDateKey;
            const isToday = isTodayDate(item.dateKey);

            return (
              <Pressable
                key={item.dateKey}
                style={[
                  styles.calendarDayCard,
                  isSelected && styles.calendarDayCardSelected,
                  isToday && !isSelected && styles.calendarDayCardToday,
                ]}
                onPress={() => handleSelectCalendarDate(item.dateKey)}
                accessibilityRole="button"
                accessibilityLabel={`${item.dayLabel}, ${item.dateDisplay}`}
              >
                <Text
                  style={[
                    styles.calDayLabel,
                    isSelected && styles.calDayLabelSelected,
                    isToday && !isSelected && styles.calDayLabelToday,
                  ]}
                >
                  {isToday ? "TODAY" : item.dayLabel}
                </Text>
                <Text
                  style={[
                    styles.calDateDisplay,
                    isSelected && styles.calDateDisplaySelected,
                  ]}
                >
                  {item.dateDisplay}
                </Text>
                {item.hasTasks ? (
                  <View
                    style={[
                      styles.taskDot,
                      isSelected ? styles.taskDotSelected : item.hasPending ? styles.taskDotPending : styles.taskDotCompleted,
                    ]}
                  />
                ) : (
                  <View style={styles.taskDotPlaceholder} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Scope Tabs (when not filtering by calendar date) ── */}
      {!selectedDateKey ? (
        <View style={styles.tabBar}>
          <Pressable
            style={[styles.tabBtn, activeTab === "today" && styles.tabBtnActive]}
            onPress={() => setActiveTab("today")}
          >
            <Text style={[styles.tabBtnText, activeTab === "today" && styles.tabBtnTextActive]}>
              Today's Tasks
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabBtn, activeTab === "upcoming" && styles.tabBtnActive]}
            onPress={() => setActiveTab("upcoming")}
          >
            <Text style={[styles.tabBtnText, activeTab === "upcoming" && styles.tabBtnTextActive]}>
              Upcoming
            </Text>
          </Pressable>
          <Pressable
            style={[styles.tabBtn, activeTab === "history" && styles.tabBtnActive]}
            onPress={() => setActiveTab("history")}
          >
            <Text style={[styles.tabBtnText, activeTab === "history" && styles.tabBtnTextActive]}>
              Completed History
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.selectedDateBanner}>
          <Text style={styles.selectedDateBannerText}>
            Showing tasks for {selectedDateKey}
          </Text>
          <Pressable onPress={() => setSelectedDateKey("")}>
            <Text style={styles.clearDateText}>View All Tabs</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0040a1" />
          <Text style={styles.muted}>Loading assigned dispatches…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 80, 100) },
          ]}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} />
          }
        >
          {displayedDispatches.length === 0 ? (
            <View style={styles.empty}>
              <CheckCircle2 size={42} color="#94a3b8" />
              <Text style={styles.emptyTitle}>
                {selectedDateKey
                  ? "No tasks assigned for this date"
                  : activeTab === "today"
                  ? "No actionable tasks for today"
                  : activeTab === "upcoming"
                  ? "No upcoming scheduled tasks"
                  : "No completed tasks on record"}
              </Text>
              <Text style={styles.muted}>
                {selectedDateKey
                  ? "You do not have any field assignments scheduled for the selected date."
                  : activeTab === "today"
                  ? "You are all caught up! Use the calendar above to browse future dates."
                  : "Assigned tasks will appear here once scheduled by the Municipal Engineer."}
              </Text>
            </View>
          ) : (
            displayedDispatches.map((dispatch) => {
              const isToday = isTodayDate(dispatch.schedule.scheduledDate);
              const nowMs = currentTime;
              const startTimeMs = new Date(dispatch.schedule.startTimeRaw).getTime();
              const endTimeMs = new Date(dispatch.schedule.endTimeRaw).getTime();

              const isStartTimeArrived = nowMs >= startTimeMs;
              const isEndTimeArrived = nowMs >= endTimeMs;

              const canStart = dispatch.dispatchStatus === "PENDING" && isToday;
              const canComplete =
                (dispatch.dispatchStatus === "DISPATCHED" || dispatch.dispatchStatus === "IN_PROGRESS") && isToday;
              const isUpdating = updatingId === dispatch.id;
              const isStartDisabled = isUpdating || !isStartTimeArrived;
              const isCompleteDisabled = isUpdating || !isEndTimeArrived;

              const isFuture = !isToday;
              const isCompleted = dispatch.dispatchStatus === "COMPLETED";
              const isCancelled = dispatch.dispatchStatus === "CANCELLED";

              return (
                <View
                  key={dispatch.id}
                  style={[
                    styles.card,
                    isCompleted && styles.cardCompleted,
                    isCancelled && styles.cardCancelled,
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.wardIcon,
                        isCompleted
                          ? styles.wardIconCompleted
                          : isCancelled
                          ? styles.wardIconCancelled
                          : styles.wardIconActive,
                      ]}
                    >
                      <MapPin
                        size={18}
                        color={isCompleted ? "#16a34a" : isCancelled ? "#dc2626" : "#0040a1"}
                      />
                    </View>
                    <View style={styles.cardHeading}>
                      <Text style={styles.wardName}>
                        {dispatch.schedule.wardName}
                      </Text>
                      <Text style={styles.area}>
                        {dispatch.schedule.wardDescription || dispatch.schedule.wardName}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        isCompleted
                          ? styles.statusBadgeCompleted
                          : isCancelled
                          ? styles.statusBadgeCancelled
                          : dispatch.dispatchStatus === "DISPATCHED"
                          ? styles.statusBadgeStarted
                          : styles.statusBadgePending,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isCompleted
                            ? styles.statusTextCompleted
                            : isCancelled
                            ? styles.statusTextCancelled
                            : dispatch.dispatchStatus === "DISPATCHED"
                            ? styles.statusTextStarted
                            : styles.statusTextPending,
                        ]}
                      >
                        {dispatch.dispatchStatus}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.scheduleInfo}>
                    <Clock3 size={15} color="#64748b" />
                    <Text style={styles.scheduleText}>
                      {dispatch.schedule.scheduledDate} ·{" "}
                      {dispatch.schedule.startTime}–{dispatch.schedule.endTime}
                    </Text>
                  </View>

                  {/* Planned Schedule status vs Confirmed Dispatch status */}
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Schedule Status:</Text>
                    <Text style={styles.detailValue}>{dispatch.schedule.status}</Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Field Status:</Text>
                    <Text style={[styles.detailValue, { fontWeight: "700" }]}>
                      {dispatch.statusLabel}
                    </Text>
                  </View>

                  {dispatch.remarks ? (
                    <Text style={styles.remarks}>Note: {dispatch.remarks}</Text>
                  ) : null}

                  {/* Notice for future tasks */}
                  {isFuture && !isCompleted && !isCancelled ? (
                    <View style={styles.futureNotice}>
                      <Info size={14} color="#0369a1" />
                      <Text style={styles.futureNoticeText}>
                        Upcoming assignment. Actions permitted on scheduled date ({dispatch.schedule.scheduledDate}).
                      </Text>
                    </View>
                  ) : null}

                  {/* Operational Action Buttons */}
                  {canStart ? (
                    <View style={styles.actionContainer}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isStartDisabled}
                        style={[
                          styles.actionButton,
                          styles.startButton,
                          isStartDisabled && styles.disabledButton,
                        ]}
                        onPress={() => void handleStartDispatch(dispatch)}
                      >
                        {isUpdating ? (
                          <ActivityIndicator color="#ffffff" size="small" />
                        ) : (
                          <>
                            <Play size={16} color="#ffffff" />
                            <Text style={styles.actionText}>
                              {isStartTimeArrived
                                ? "Start Dispatch"
                                : `Starts at ${dispatch.schedule.startTime}`}
                            </Text>
                          </>
                        )}
                      </Pressable>
                      {!isStartTimeArrived && (
                        <View style={styles.timeNoticeWrap}>
                          <Clock3 size={13} color="#64748b" />
                          <Text style={styles.timeNoticeText}>
                            Valve opening timing ({dispatch.schedule.startTime}) has not arrived yet.
                          </Text>
                        </View>
                      )}
                    </View>
                  ) : canComplete ? (
                    <View style={styles.actionContainer}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={isCompleteDisabled}
                        style={[
                          styles.actionButton,
                          styles.completeButton,
                          isCompleteDisabled && styles.disabledButton,
                        ]}
                        onPress={() => handleOpenCompleteModal(dispatch)}
                      >
                        {isUpdating ? (
                          <ActivityIndicator color="#ffffff" size="small" />
                        ) : (
                          <>
                            <CheckCircle2 size={16} color="#ffffff" />
                            <Text style={styles.actionText}>
                              {isEndTimeArrived
                                ? "Complete Dispatch"
                                : `Closing at ${dispatch.schedule.endTime}`}
                            </Text>
                          </>
                        )}
                      </Pressable>
                      {!isEndTimeArrived && (
                        <View style={styles.timeNoticeWrap}>
                          <Clock3 size={13} color="#64748b" />
                          <Text style={styles.timeNoticeText}>
                            Water valve closing time ({dispatch.schedule.endTime}) has not arrived yet.
                          </Text>
                        </View>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ── Complete Dispatch Confirmation Modal ── */}
      <Modal visible={!!completingDispatch} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <CheckCircle2 size={24} color="#16a34a" />
              <Text style={styles.modalTitle}>Confirm Dispatch Completion</Text>
            </View>

            <Text style={styles.modalDesc}>
              Confirm that water release for{" "}
              <Text style={{ fontWeight: "700", color: "#0f172a" }}>
                {completingDispatch?.schedule.wardName}
              </Text>{" "}
              has been successfully concluded in the field.
            </Text>

            <View style={styles.modalInputGroup}>
              <Text style={styles.modalInputLabel}>Completion Remarks (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. Distribution concluded normally and valves secured"
                placeholderTextColor="#94a3b8"
                value={completionRemarks}
                onChangeText={setCompletionRemarks}
                multiline
              />
            </View>

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setCompletingDispatch(null)}
                disabled={updatingId !== null}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={styles.modalConfirmBtn}
                onPress={() => void handleConfirmComplete()}
                disabled={updatingId !== null}
              >
                {updatingId ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>Confirm Complete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  title: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  subtitle: { marginTop: 4, fontSize: 13, color: "#64748b" },

  // Calendar Strip
  calendarStripContainer: {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingVertical: 10,
  },
  calendarStripHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  calendarStripTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  clearDateFilterText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0040a1",
  },
  calendarScrollContent: {
    paddingHorizontal: 14,
    gap: 8,
  },
  calendarDayCard: {
    width: 64,
    height: 68,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  calendarDayCardToday: {
    borderColor: "#0040a1",
    borderWidth: 1.5,
  },
  calendarDayCardSelected: {
    backgroundColor: "#0040a1",
    borderColor: "#0040a1",
  },
  calDayLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748b",
  },
  calDayLabelToday: {
    color: "#0040a1",
  },
  calDayLabelSelected: {
    color: "#ffffff",
  },
  calDateDisplay: {
    fontSize: 13,
    fontWeight: "800",
    color: "#0f172a",
    marginTop: 2,
    marginBottom: 2,
  },
  calDateDisplaySelected: {
    color: "#ffffff",
  },
  taskDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  taskDotSelected: { backgroundColor: "#ffffff" },
  taskDotPending: { backgroundColor: "#0040a1" },
  taskDotCompleted: { backgroundColor: "#16a34a" },
  taskDotPlaceholder: { width: 6, height: 6, marginTop: 2 },

  // Tabs
  tabBar: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  tabBtnActive: {
    backgroundColor: "#e0e7ff",
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748b",
  },
  tabBtnTextActive: {
    color: "#0040a1",
    fontWeight: "700",
  },
  selectedDateBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#eff6ff",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#bfdbfe",
  },
  selectedDateBannerText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1e40af",
  },
  clearDateText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0040a1",
  },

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

  // Card
  card: {
    padding: 16,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  cardCompleted: {
    backgroundColor: "#f0fdf4",
    borderColor: "#bbf7d0",
  },
  cardCancelled: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  wardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  wardIconActive: { backgroundColor: "#dbeafe" },
  wardIconCompleted: { backgroundColor: "#dcfce7" },
  wardIconCancelled: { backgroundColor: "#fee2e2" },
  cardHeading: { flex: 1 },
  wardName: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  area: { marginTop: 2, fontSize: 12, color: "#64748b" },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgePending: { backgroundColor: "#f1f5f9" },
  statusBadgeStarted: { backgroundColor: "#e0f2fe" },
  statusBadgeCompleted: { backgroundColor: "#dcfce7" },
  statusBadgeCancelled: { backgroundColor: "#fee2e2" },

  statusBadgeText: { fontSize: 11, fontWeight: "800" },
  statusTextPending: { color: "#475569" },
  statusTextStarted: { color: "#0284c7" },
  statusTextCompleted: { color: "#16a34a" },
  statusTextCancelled: { color: "#dc2626" },

  scheduleInfo: { flexDirection: "row", alignItems: "center", gap: 7 },
  scheduleText: { flex: 1, fontSize: 13, color: "#334155", fontWeight: "600" },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  detailLabel: { fontSize: 12, color: "#64748b" },
  detailValue: { fontSize: 12, color: "#0f172a" },
  remarks: { fontSize: 12, color: "#64748b", lineHeight: 18, fontStyle: "italic" },

  futureNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#f0f9ff",
    borderWidth: 1,
    borderColor: "#bae6fd",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  futureNoticeText: {
    flex: 1,
    fontSize: 12,
    color: "#0369a1",
    fontWeight: "500",
  },

  actionContainer: {
    gap: 4,
    marginTop: 4,
  },
  actionButton: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  startButton: {
    backgroundColor: "#0040a1",
  },
  completeButton: {
    backgroundColor: "#16a34a",
  },
  disabledButton: {
    backgroundColor: "#94a3b8",
    opacity: 0.65,
  },
  timeNoticeWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 4,
    marginTop: 2,
  },
  timeNoticeText: {
    fontSize: 11.5,
    color: "#64748b",
    fontWeight: "500",
  },
  actionText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 22,
    width: "100%",
    maxWidth: 400,
    gap: 14,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0f172a",
  },
  modalDesc: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 19,
  },
  modalInputGroup: {
    gap: 6,
  },
  modalInputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: "#0f172a",
    minHeight: 60,
    textAlignVertical: "top",
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#475569",
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#16a34a",
  },
  modalConfirmText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
});
