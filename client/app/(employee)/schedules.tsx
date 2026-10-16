import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Droplets,
  Calendar,
  Clock,
  Megaphone,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  Filter,
  Map,
  Wrench,
  History,
  ChevronDown,
  Bell,
  X,
  Check,
  RotateCcw,
  Ban,
  Activity,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import DateTimePicker, { type DateTimePickerChangeEvent } from "@expo/ui/community/datetime-picker";
import {
  waterScheduleService,
  BackendScheduleItem,
  PlumberUser,
} from "../../src/services/waterSchedule.service";
import { getApiErrorMessage } from "../../src/api/client";
import { Ward } from "../../src/data/mockWards";
import { subscribeToWaterEvents } from "../../src/lib/socket";

export default function WaterScheduleManagementScreen() {
  const router = useRouter();

  // Wards, Plumbers and Schedules from API
  const [wards, setWards] = useState<Ward[]>([]);
  const [plumbers, setPlumbers] = useState<PlumberUser[]>([]);
  const [schedules, setSchedules] = useState<BackendScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const now = new Date();
  const initialIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const initialDisplay = now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);
  const [selectedPlumber, setSelectedPlumber] = useState<PlumberUser | null>(null);
  const [scheduleDate, setScheduleDate] = useState(initialIso);
  const [displayDate, setDisplayDate] = useState(initialDisplay);
  const [startTime, setStartTime] = useState("06:00 AM");
  const [endTime, setEndTime] = useState("07:30 AM");

  // Underlying Date objects that drive the native DateTimePicker components.
  const [datePickerValue, setDatePickerValue] = useState<Date>(() => new Date());
  const [startTimePickerValue, setStartTimePickerValue] = useState<Date>(() => {
    const d = new Date(); d.setHours(6, 0, 0, 0); return d;
  });
  const [endTimePickerValue, setEndTimePickerValue] = useState<Date>(() => {
    const d = new Date(); d.setHours(7, 30, 0, 0); return d;
  });
  const [remarks, setRemarks] = useState("");
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);

  // Pickers & Modals
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [showWardPicker, setShowWardPicker] = useState(false);
  const [showPlumberPicker, setShowPlumberPicker] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterType, setFilterType] = useState<"All" | "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED">("All");

  // Reschedule Reason Modal
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState("");

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedWards, fetchedSchedules, fetchedPlumbers] = await Promise.all([
        waterScheduleService.getWards(),
        waterScheduleService.fetchSchedules(),
        waterScheduleService.getPlumbers(),
      ]);

      setWards(fetchedWards);
      if (fetchedWards.length > 0 && !selectedWard) {
        setSelectedWard(fetchedWards[4] || fetchedWards[0] || null); // Default to Ward 5
      }
      setSchedules(fetchedSchedules);
      setPlumbers(fetchedPlumbers);
      if (fetchedPlumbers.length > 0 && !selectedPlumber) {
        setSelectedPlumber(fetchedPlumbers[0] || null);
      }
    } catch (err) {
      console.error("Failed to load schedule data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedWard, selectedPlumber]);

  useEffect(() => {
    loadData();

    // Instant real-time updates via Socket.IO
    const unsubscribe = subscribeToWaterEvents((event) => {
      console.log(`[Socket.io schedules.tsx] Real-time event received: ${event}`);
      loadData();
    });

    return () => {
      unsubscribe();
    };
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  // Handle Form Submission (Create or Reschedule)
  const handleSaveSchedule = async () => {
    if (!selectedWard) {
      Alert.alert("Missing Ward", "Please select a municipal ward.");
      return;
    }
    if (!selectedPlumber) {
      Alert.alert("Missing Assigned Plumber", "Please select an assigned field plumber for this ward.");
      return;
    }
    if (!startTime || !endTime) {
      Alert.alert("Missing Timings", "Please select start and end times.");
      return;
    }

    if (editingScheduleId) {
      // Opening reschedule modal to prompt for mandatory reason
      setShowRescheduleModal(true);
      return;
    }

    // Creating new schedule for following dates
    try {
      setSubmitting(true);
      await waterScheduleService.createSchedule({
        wardId: selectedWard.id,
        scheduledDate: scheduleDate,
        startTime,
        endTime,
        plumberId: selectedPlumber.id,
        repeatDays: 7,
        remarks: remarks.trim() || undefined,
      });

      Alert.alert(
        "Schedule Published",
        `Water supply schedule successfully created for ${selectedWard.name} across following dates with assigned plumber ${selectedPlumber.fullname}.`
      );
      setRemarks("");
      loadData();
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to create schedule.");
      Alert.alert("Scheduling Conflict / Error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Confirm Reschedule
  const handleConfirmReschedule = async () => {
    if (!editingScheduleId) return;
    if (!rescheduleReason.trim()) {
      Alert.alert("Reason Required", "Please provide a valid rescheduling reason.");
      return;
    }

    try {
      setSubmitting(true);
      await waterScheduleService.rescheduleSchedule(editingScheduleId, {
        newStartTime: startTime,
        newEndTime: endTime,
        reason: rescheduleReason.trim(),
        newDate: scheduleDate,
      });

      Alert.alert("Schedule Rescheduled", `Revised timings published for ${selectedWard?.name || "ward"}.`);
      setShowRescheduleModal(false);
      setRescheduleReason("");
      setEditingScheduleId(null);
      loadData();
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to reschedule.");
      Alert.alert("Reschedule Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Cancel Schedule
  const handleCancelSchedule = (item: BackendScheduleItem) => {
    Alert.alert(
      "Cancel Water Supply Schedule",
      `Are you sure you want to cancel the schedule for ${item.wardName} (${item.startTime} - ${item.endTime})?`,
      [
        { text: "No, Keep Schedule", style: "cancel" },
        {
          text: "Yes, Cancel Schedule",
          style: "destructive",
          onPress: async () => {
            try {
              setSubmitting(true);
              await waterScheduleService.cancelSchedule(item.id, {
                reason: "Cancelled by Municipal Engineer",
              });
              Alert.alert("Schedule Cancelled", `The schedule for ${item.wardName} has been cancelled.`);
              loadData();
            } catch (err) {
              const msg = getApiErrorMessage(err, "Failed to cancel schedule.");
              Alert.alert("Cancellation Error", msg);
            } finally {
              setSubmitting(false);
            }
          },
        },
      ]
    );
  };

  // ─── Date / Time formatting helpers ────────────────────────────────────────

  /** Formats a Date to "YYYY-MM-DD" (local time, no UTC drift). */
  const toIsoDate = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  /** Formats a Date to "MMM DD, YYYY" display label (local time). */
  const toDisplayDate = (d: Date): string => {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  /** Formats a Date to "hh:mm AM/PM" 12-hour string (local time). */
  const toTime12h = (d: Date): string => {
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  };

  /** Parses a "hh:mm AM/PM" string into a Date whose time fields match. */
  const parseTime12h = (timeStr: string): Date => {
    const isPM = timeStr.toUpperCase().includes("PM");
    const clean = timeStr.replace(/AM|PM/gi, "").trim();
    const [hStr, mStr] = clean.split(":");
    let h = parseInt(hStr ?? "6", 10);
    const min = parseInt(mStr ?? "0", 10);
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;
    const d = new Date();
    d.setHours(h, min, 0, 0);
    return d;
  };

  /** Parses a "YYYY-MM-DD" string into a local-midnight Date. */
  const parseIsoDate = (iso: string): Date => {
    const [y, m, day] = iso.split("-").map(Number);
    return new Date(y ?? 2026, (m ?? 10) - 1, day ?? 1);
  };

  // ─── Picker change handlers ─────────────────────────────────────────────────

  const handleDateChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    setDatePickerValue(selected);
    setScheduleDate(toIsoDate(selected));
    setDisplayDate(toDisplayDate(selected));
    setShowDatePicker(false);
  };

  const handleStartTimeChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    setStartTimePickerValue(selected);
    setStartTime(toTime12h(selected));
    setShowStartTimePicker(false);
  };

  const handleEndTimeChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    // Validate: end time must be after start time
    if (selected.getTime() <= startTimePickerValue.getTime()) {
      Alert.alert("Invalid End Time", "End time must be later than the start time.");
      setShowEndTimePicker(false);
      return;
    }
    setEndTimePickerValue(selected);
    setEndTime(toTime12h(selected));
    setShowEndTimePicker(false);
  };

  // ─── Edit / Reschedule load ─────────────────────────────────────────────────

  const handleEditSchedule = (item: BackendScheduleItem) => {
    setEditingScheduleId(item.id);
    const wardMatch = wards.find((w) => w.id === item.wardId || w.number === item.wardNumber);
    if (wardMatch) setSelectedWard(wardMatch);

    // Sync string state
    setScheduleDate(item.scheduledDate);
    setDisplayDate(toDisplayDate(parseIsoDate(item.scheduledDate)));
    setStartTime(item.startTime);
    setEndTime(item.endTime);

    // Sync underlying Date objects
    setDatePickerValue(parseIsoDate(item.scheduledDate));
    setStartTimePickerValue(parseTime12h(item.startTime));
    setEndTimePickerValue(parseTime12h(item.endTime));

    Alert.alert("Loaded for Rescheduling", `Details for ${item.wardName} loaded into Schedule Editor.`);
  };

  const activeCount = schedules.filter((s) => s.status === "ONGOING" || s.status === "SCHEDULED").length;
  const disruptionCount = schedules.filter((s) => s.status === "CANCELLED" || s.isRescheduled).length;

  const filteredSchedules = schedules.filter((s) => {
    if (filterType === "All") return true;
    return s.status === filterType;
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <Text style={styles.brandTitle}>Municipal Services • Water Dept</Text>
        <Pressable
          style={styles.bellBtn}
          onPress={() => router.push("/(employee)/notifications" as any)}
        >
          <Bell size={20} color="#0f172a" strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Page Title & Subtitle */}
        <View style={styles.headerSection}>
          <Text style={styles.pageTitle}>Water Schedule Management</Text>
          <Text style={styles.pageSubtitle}>
            Engineer Control Desk. Manage distribution timings for 15 municipal wards.
            Schedule windows, reschedule with reason, and track plumber dispatch reports.
          </Text>
        </View>

        {/* Schedule Editor Card */}
        <View style={styles.editorCard}>
          <View style={styles.cardHeaderRow}>
            <Droplets size={20} color="#0040a1" strokeWidth={2.2} />
            <Text style={styles.cardHeaderTitle}>
              {editingScheduleId ? "Reschedule Supply Window" : "Create Supply Schedule"}
            </Text>
            {editingScheduleId && (
              <Pressable
                style={styles.cancelEditBtn}
                onPress={() => {
                  setEditingScheduleId(null);
                  setRemarks("");
                }}
              >
                <Text style={styles.cancelEditText}>Cancel Edit</Text>
              </Pressable>
            )}
          </View>

          {/* Municipal Ward Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Municipal Ward (1 of 15)</Text>
            <Pressable
              style={styles.selectBox}
              onPress={() => setShowWardPicker(true)}
              accessibilityRole="button"
            >
              <Text style={styles.selectBoxText} numberOfLines={1}>
                {selectedWard ? `${selectedWard.name} (${selectedWard.sectorName})` : "Select Municipal Ward..."}
              </Text>
              <ChevronDown size={18} color="#64748b" strokeWidth={2} />
            </Pressable>
          </View>

          {/* Assigned Field Plumber Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Assigned Field Plumber (Ward Plumber)</Text>
            <Pressable
              style={styles.selectBox}
              onPress={() => setShowPlumberPicker(true)}
              accessibilityRole="button"
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                <Wrench size={16} color="#0040a1" />
                <Text style={styles.selectBoxText} numberOfLines={1}>
                  {selectedPlumber
                    ? `${selectedPlumber.fullname} ${selectedPlumber.mobile_no ? `(${selectedPlumber.mobile_no})` : ""}`
                    : "Select Assigned Plumber..."}
                </Text>
              </View>
              <ChevronDown size={18} color="#64748b" strokeWidth={2} />
            </Pressable>
          </View>

          {/* Schedule Date (Calendar Component) */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Schedule Date</Text>
            <Pressable
              style={styles.iconInputWrap}
              onPress={() => setShowDatePicker(true)}
              accessibilityRole="button"
            >
              <Text style={styles.iconInputText}>{displayDate}</Text>
              <Calendar size={18} color="#0040a1" strokeWidth={2} />
            </Pressable>
          </View>

          {/* Start Time & End Time (Clock / Time Picker Components) */}
          <View style={styles.timeRow}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>Start Time</Text>
              <Pressable
                style={styles.iconInputWrap}
                onPress={() => setShowStartTimePicker(true)}
                accessibilityRole="button"
              >
                <Text style={styles.iconInputText}>{startTime}</Text>
                <Clock size={16} color="#0040a1" strokeWidth={2} />
              </Pressable>
            </View>

            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.inputLabel}>End Time</Text>
              <Pressable
                style={styles.iconInputWrap}
                onPress={() => setShowEndTimePicker(true)}
                accessibilityRole="button"
              >
                <Text style={styles.iconInputText}>{endTime}</Text>
                <Clock size={16} color="#0040a1" strokeWidth={2} />
              </Pressable>
            </View>
          </View>

          {/* Optional Remarks */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Operational Remarks (Optional)</Text>
            <TextInput
              style={styles.remarksInput}
              placeholder="e.g. Gravity feeder supply for Sector 15"
              placeholderTextColor="#94a3b8"
              value={remarks}
              onChangeText={setRemarks}
            />
          </View>

          {/* Buttons */}
          <View style={styles.editorButtons}>
            <Pressable
              style={[styles.saveScheduleBtn, submitting && styles.btnDisabled]}
              onPress={handleSaveSchedule}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Calendar size={18} color="#ffffff" strokeWidth={2.2} />
                  <Text style={styles.saveScheduleText}>
                    {editingScheduleId ? "Review & Reschedule" : "Save & Publish Schedule"}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* Metrics Row */}
        <View style={styles.metricsRow}>
          <View style={styles.metricCardActive}>
            <CheckCircle2 size={22} color="#16a34a" strokeWidth={2.2} />
            <Text style={styles.metricLabel}>ACTIVE / SCHEDULED</Text>
            <Text style={styles.metricValueActive}>{activeCount}</Text>
          </View>

          <View style={styles.metricCardDisruption}>
            <AlertTriangle size={22} color="#dc2626" strokeWidth={2.2} />
            <Text style={styles.metricLabelDisruption}>RESCHEDULED / CUTS</Text>
            <Text style={styles.metricValueDisruption}>{disruptionCount}</Text>
          </View>
        </View>

        {/* Current Active Schedules Card */}
        <View style={styles.activeSchedulesCard}>
          <View style={styles.activeCardHeader}>
            <View style={styles.activeTitleRow}>
              <ClipboardList size={20} color="#0f172a" strokeWidth={2} />
              <Text style={styles.activeHeaderTitle}>
                Municipal Schedules ({filteredSchedules.length})
              </Text>
            </View>
            <Pressable
              style={styles.filterBtn}
              onPress={() => setShowFilterModal(true)}
            >
              <Filter size={18} color="#0040a1" strokeWidth={2} />
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color="#0040a1" size="small" />
              <Text style={styles.loadingText}>Loading water schedules...</Text>
            </View>
          ) : filteredSchedules.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No schedules match the selected criteria.</Text>
            </View>
          ) : (
            <View style={styles.schedulesList}>
              {filteredSchedules.map((item, idx) => {
                const isCancelled = item.status === "CANCELLED";
                const isOngoing = item.status === "ONGOING";
                const isCompleted = item.status === "COMPLETED";
                const isLast = idx === filteredSchedules.length - 1;

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.scheduleItem,
                      isCancelled && styles.scheduleItemRestricted,
                      !isLast && styles.scheduleItemBorder,
                    ]}
                  >
                    <View style={styles.itemTopRow}>
                      <View
                        style={[
                          styles.itemIconCircle,
                          isCancelled
                            ? styles.iconCircleRestricted
                            : isCompleted
                            ? styles.iconCircleCompleted
                            : styles.iconCircleActive,
                        ]}
                      >
                        {isCancelled ? (
                          <Ban size={18} color="#dc2626" strokeWidth={2} />
                        ) : isOngoing ? (
                          <Activity size={18} color="#16a34a" strokeWidth={2} />
                        ) : (
                          <Map size={18} color="#0040a1" strokeWidth={2} />
                        )}
                      </View>

                      <View style={styles.itemInfo}>
                        <Text style={styles.itemZone}>{item.wardName}</Text>
                        <View style={styles.itemMetaRow}>
                          <Calendar size={13} color="#64748b" />
                          <Text style={styles.itemMetaText}>{item.scheduledDate}</Text>
                        </View>
                        <View style={styles.itemMetaRow}>
                          <Clock size={13} color="#64748b" />
                          <Text style={styles.itemMetaText}>
                            {item.startTime} - {item.endTime} ({item.duration})
                          </Text>
                        </View>

                        {/* Plumber Dispatch Status */}
                        <View style={styles.dispatchStatusRow}>
                          <Text style={styles.dispatchStatusLabel}>Field Dispatch:</Text>
                          <Text
                            style={[
                              styles.dispatchStatusValue,
                              item.dispatch.dispatchStatus === "COMPLETED" && styles.dispatchCompletedText,
                              item.dispatch.dispatchStatus === "DISPATCHED" && styles.dispatchStartedText,
                            ]}
                          >
                            {item.dispatch.statusLabel}
                          </Text>
                        </View>

                        {/* Assigned Plumber */}
                        {item.dispatch.plumber && (
                          <View style={styles.dispatchStatusRow}>
                            <Text style={styles.dispatchStatusLabel}>Assigned Plumber:</Text>
                            <Text style={[styles.dispatchStatusValue, { color: "#0040a1", fontWeight: "700" }]}>
                              {item.dispatch.plumber.fullname}
                            </Text>
                          </View>
                        )}

                        {item.rescheduleReason && (
                          <Text style={styles.reasonSnippet} numberOfLines={2}>
                            Notice: {item.rescheduleReason}
                          </Text>
                        )}
                      </View>
                    </View>

                    {/* Bottom Status & Action Buttons */}
                    <View style={styles.itemBottomRow}>
                      <View
                        style={[
                          styles.badge,
                          isOngoing
                            ? styles.badgeOngoing
                            : item.status === "SCHEDULED"
                            ? styles.badgeActive
                            : isCancelled
                            ? styles.badgeRestricted
                            : styles.badgeCompleted,
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            isOngoing
                              ? styles.badgeTextOngoing
                              : item.status === "SCHEDULED"
                              ? styles.badgeTextActive
                              : isCancelled
                              ? styles.badgeTextRestricted
                              : styles.badgeTextCompleted,
                          ]}
                        >
                          {item.status}
                        </Text>
                      </View>

                      <View style={styles.cardActionsRow}>
                        {!isCancelled && !isCompleted && (
                          <>
                            <Pressable
                              style={styles.editBtnSmall}
                              onPress={() => handleEditSchedule(item)}
                            >
                              <Text style={styles.editLink}>Reschedule</Text>
                            </Pressable>

                            <Pressable
                              style={styles.cancelBtnSmall}
                              onPress={() => handleCancelSchedule(item)}
                            >
                              <Text style={styles.cancelLink}>Cancel</Text>
                            </Pressable>
                          </>
                        )}
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <Pressable
            style={styles.historicalLinkContainer}
            onPress={() => setShowHistoryModal(true)}
          >
            <Text style={styles.historicalLinkText}>View Historical Change Audit</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Date Picker — Expo UI DateTimePicker (mounted only when open, dismisses on select/cancel) */}
      {showDatePicker && (
        <DateTimePicker
          mode="date"
          value={datePickerValue}
          minimumDate={new Date()}
          accentColor="#0040a1"
          onValueChange={handleDateChange}
          onDismiss={() => setShowDatePicker(false)}
        />
      )}

      {/* Start Time Picker — native dialog on Android, inline on iOS */}
      {showStartTimePicker && (
        <DateTimePicker
          mode="time"
          value={startTimePickerValue}
          accentColor="#0040a1"
          onValueChange={handleStartTimeChange}
          onDismiss={() => setShowStartTimePicker(false)}
        />
      )}

      {/* End Time Picker — native dialog on Android, inline on iOS */}
      {showEndTimePicker && (
        <DateTimePicker
          mode="time"
          value={endTimePickerValue}
          accentColor="#0040a1"
          onValueChange={handleEndTimeChange}
          onDismiss={() => setShowEndTimePicker(false)}
        />
      )}

      {/* Ward Selector Modal (15 Municipal Wards) */}
      <Modal visible={showWardPicker} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowWardPicker(false)}>
          <View style={styles.pickerModal}>
            <Text style={styles.pickerTitle}>Select Municipal Ward (1 to 15)</Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {wards.map((w) => (
                <Pressable
                  key={w.id}
                  style={styles.pickerOption}
                  onPress={() => {
                    setSelectedWard(w);
                    setShowWardPicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.pickerOptionText,
                      selectedWard?.id === w.id && styles.pickerOptionTextActive,
                    ]}
                  >
                    {w.name} - {w.sectorName}
                  </Text>
                  {selectedWard?.id === w.id && <Check size={16} color="#0040a1" strokeWidth={2.5} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      {/* Plumber Selector Modal */}
      <Modal visible={showPlumberPicker} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowPlumberPicker(false)}>
          <View style={styles.pickerModal}>
            <Text style={styles.pickerTitle}>Assign Plumber to Ward</Text>
            {plumbers.length === 0 ? (
              <View style={{ padding: 20, alignItems: "center" }}>
                <Text style={{ fontSize: 13, color: "#64748b", textAlign: "center" }}>
                  No active plumbers found in system.
                </Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 380 }}>
                {plumbers.map((p) => (
                  <Pressable
                    key={p.id}
                    style={styles.pickerOption}
                    onPress={() => {
                      setSelectedPlumber(p);
                      setShowPlumberPicker(false);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selectedPlumber?.id === p.id && styles.pickerOptionTextActive,
                        ]}
                      >
                        {p.fullname}
                      </Text>
                      <Text style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                        {p.email} {p.mobile_no ? `• ${p.mobile_no}` : ""}
                      </Text>
                    </View>
                    {selectedPlumber?.id === p.id && <Check size={16} color="#0040a1" strokeWidth={2.5} />}
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
        </Pressable>
      </Modal>

      {/* Reschedule Confirmation Modal with Mandatory Reason */}
      <Modal visible={showRescheduleModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.rescheduleModalCard}>
            <View style={styles.rescheduleModalHeader}>
              <RotateCcw size={20} color="#0040a1" />
              <Text style={styles.rescheduleModalTitle}>Confirm Rescheduling</Text>
            </View>

            <Text style={styles.rescheduleModalPrompt}>
              Revised timings: {startTime} - {endTime} for {selectedWard?.name}.{"\n"}
              Please provide the official rescheduling reason for citizen notification:
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="e.g. Feeder line pipeline maintenance / pressure stabilization"
              placeholderTextColor="#94a3b8"
              value={rescheduleReason}
              onChangeText={setRescheduleReason}
              multiline
              numberOfLines={3}
            />

            <View style={styles.rescheduleActionRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowRescheduleModal(false)}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.modalSubmitBtn}
                onPress={handleConfirmReschedule}
                disabled={submitting}
              >
                <Text style={styles.modalSubmitBtnText}>Publish Reschedule</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal visible={showFilterModal} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowFilterModal(false)}>
          <View style={styles.pickerModal}>
            <Text style={styles.pickerTitle}>Filter by Status</Text>
            {(["All", "SCHEDULED", "ONGOING", "COMPLETED", "CANCELLED"] as const).map((ft) => (
              <Pressable
                key={ft}
                style={styles.pickerOption}
                onPress={() => {
                  setFilterType(ft);
                  setShowFilterModal(false);
                }}
              >
                <Text style={[styles.pickerOptionText, filterType === ft && styles.pickerOptionTextActive]}>
                  {ft === "All" ? "All Schedules" : ft}
                </Text>
                {filterType === ft && <Check size={16} color="#0040a1" strokeWidth={2.5} />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Historical Change History Modal */}
      <Modal visible={showHistoryModal} transparent animationType="slide">
        <View style={styles.historyModalOverlay}>
          <View style={styles.historyModalCard}>
            <View style={styles.historyModalHeader}>
              <Text style={styles.historyModalTitle}>Schedule Changes History</Text>
              <Pressable onPress={() => setShowHistoryModal(false)}>
                <X size={20} color="#64748b" />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {schedules
                .filter((s) => s.isRescheduled || s.status === "CANCELLED")
                .map((s) => (
                  <View key={s.id} style={styles.historyItem}>
                    <Text style={styles.historyZone}>{s.wardName}</Text>
                    <Text style={styles.historySub}>
                      {s.scheduledDate} • {s.startTime} - {s.endTime}
                    </Text>
                    <Text style={styles.historyStatus}>
                      {s.rescheduleReason || (s.status === "CANCELLED" ? "Cancelled by Engineer" : "Rescheduled")}
                    </Text>
                  </View>
                ))}
              {schedules.filter((s) => s.isRescheduled || s.status === "CANCELLED").length === 0 && (
                <Text style={styles.emptyHistoryText}>No rescheduled or cancelled items recorded.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#ffffff" },
  topBar: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  brandTitle: { fontSize: 16, fontWeight: "700", color: "#0040a1" },
  bellBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40, gap: 16 },

  headerSection: { gap: 6 },
  pageTitle: { fontSize: 24, fontWeight: "800", color: "#0f172a", letterSpacing: -0.4 },
  pageSubtitle: { fontSize: 13, color: "#475569", lineHeight: 19 },

  editorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderTopWidth: 3,
    borderTopColor: "#0040a1",
    padding: 16,
    gap: 14,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  cardHeaderTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a", flex: 1, marginLeft: 8 },
  cancelEditBtn: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: "#fee2e2", borderRadius: 6 },
  cancelEditText: { fontSize: 12, color: "#dc2626", fontWeight: "600" },

  inputGroup: { gap: 6 },
  inputLabel: { fontSize: 13, fontWeight: "600", color: "#334155" },
  selectBox: {
    height: 44,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
  },
  selectBoxText: { fontSize: 14, color: "#0f172a", flex: 1 },
  iconInputWrap: {
    height: 44,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
  },
  iconInputText: { fontSize: 14, color: "#0f172a" },
  timeRow: { flexDirection: "row", gap: 12 },
  remarksInput: {
    height: 44,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    color: "#0f172a",
  },

  editorButtons: { gap: 10, marginTop: 6 },
  saveScheduleBtn: {
    backgroundColor: "#0040a1",
    height: 46,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnDisabled: { opacity: 0.6 },
  saveScheduleText: { fontSize: 14, fontWeight: "700", color: "#ffffff" },

  metricsRow: { flexDirection: "row", gap: 12 },
  metricCardActive: {
    flex: 1,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  metricLabel: { fontSize: 11, fontWeight: "700", color: "#64748b", letterSpacing: 0.5 },
  metricValueActive: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  metricCardDisruption: {
    flex: 1,
    backgroundColor: "#fff5f5",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  metricLabelDisruption: { fontSize: 11, fontWeight: "700", color: "#dc2626", letterSpacing: 0.5 },
  metricValueDisruption: { fontSize: 22, fontWeight: "800", color: "#dc2626" },

  activeSchedulesCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
  },
  activeCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  activeTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  activeHeaderTitle: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  filterBtn: { padding: 4 },

  loadingBox: { padding: 24, alignItems: "center", gap: 8 },
  loadingText: { fontSize: 13, color: "#64748b" },
  emptyBox: { padding: 24, alignItems: "center" },
  emptyText: { fontSize: 13, color: "#94a3b8" },

  schedulesList: {},
  scheduleItem: { padding: 14, gap: 10 },
  scheduleItemRestricted: { backgroundColor: "#fffafa" },
  scheduleItemBorder: { borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  itemTopRow: { flexDirection: "row", gap: 12 },
  itemIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircleActive: { backgroundColor: "#eff6ff" },
  iconCircleRestricted: { backgroundColor: "#fee2e2" },
  iconCircleCompleted: { backgroundColor: "#f1f5f9" },
  itemInfo: { flex: 1, gap: 4 },
  itemZone: { fontSize: 15, fontWeight: "700", color: "#0f172a" },
  itemMetaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  itemMetaText: { fontSize: 12, color: "#64748b" },
  dispatchStatusRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  dispatchStatusLabel: { fontSize: 11, fontWeight: "600", color: "#64748b" },
  dispatchStatusValue: { fontSize: 11, fontWeight: "700", color: "#b45309" },
  dispatchStartedText: { color: "#0284c7" },
  dispatchCompletedText: { color: "#16a34a" },
  reasonSnippet: { fontSize: 11.5, color: "#b45309", fontStyle: "italic", marginTop: 2 },

  itemBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeActive: { backgroundColor: "#dbeafe" },
  badgeOngoing: { backgroundColor: "#dcfce7" },
  badgeRestricted: { backgroundColor: "#fee2e2" },
  badgeCompleted: { backgroundColor: "#f1f5f9" },
  badgeText: { fontSize: 11, fontWeight: "700" },
  badgeTextActive: { color: "#1d4ed8" },
  badgeTextOngoing: { color: "#166534" },
  badgeTextRestricted: { color: "#b91c1c" },
  badgeTextCompleted: { color: "#64748b" },

  cardActionsRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  editBtnSmall: {},
  editLink: { fontSize: 13, fontWeight: "700", color: "#0040a1" },
  cancelBtnSmall: {},
  cancelLink: { fontSize: 13, fontWeight: "700", color: "#dc2626" },

  historicalLinkContainer: {
    padding: 12,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    backgroundColor: "#f8fafc",
  },
  historicalLinkText: { fontSize: 13, fontWeight: "600", color: "#0040a1" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  pickerModal: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 18,
    gap: 8,
  },
  pickerTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a", marginBottom: 6 },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  pickerOptionText: { fontSize: 14, color: "#334155" },
  pickerOptionTextActive: { color: "#0040a1", fontWeight: "700" },

  rescheduleModalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  rescheduleModalHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  rescheduleModalTitle: { fontSize: 17, fontWeight: "700", color: "#0f172a" },
  rescheduleModalPrompt: { fontSize: 13, color: "#475569", lineHeight: 18 },
  reasonInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: "#0f172a",
    minHeight: 70,
    textAlignVertical: "top",
  },
  rescheduleActionRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelBtnText: { fontSize: 14, fontWeight: "600", color: "#64748b" },
  modalSubmitBtn: {
    flex: 1,
    height: 42,
    backgroundColor: "#0040a1",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSubmitBtnText: { fontSize: 14, fontWeight: "700", color: "#ffffff" },

  historyModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "flex-end",
  },
  historyModalCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%",
  },
  historyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 10,
  },
  historyModalTitle: { fontSize: 17, fontWeight: "700", color: "#0f172a" },
  historyItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#f8fafc", gap: 3 },
  historyZone: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  historySub: { fontSize: 12, color: "#64748b" },
  historyStatus: { fontSize: 12, color: "#0040a1", fontStyle: "italic" },
  emptyHistoryText: { fontSize: 13, color: "#94a3b8", textAlign: "center", paddingVertical: 20 },
});
