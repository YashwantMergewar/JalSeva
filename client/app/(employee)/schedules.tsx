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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Droplets,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  Filter,
  Map,
  Wrench,
  ChevronDown,
  Bell,
  X,
  Check,
  Ban,
  Activity,
  Plus,
  Trash2,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/context/AuthContext";
import WaterScheduleScreen from "../../src/screens/WaterScheduleScreen";
// @expo/ui DateTimePicker requires Jetpack Compose native module (unavailable in Expo Go).
// Using a pure RN modal-based picker instead — zero extra dependencies.
type DateTimePickerChangeEvent = { type: string };

interface NativeDatePickerProps {
  mode: "date" | "time";
  value: Date;
  accentColor?: string;
  minimumDate?: Date;
  onValueChange: (_event: DateTimePickerChangeEvent, selected: Date) => void;
  onDismiss: () => void;
}

interface WheelRowProps {
  label: string;
  items: (number | string)[];
  selected: number | string;
  accent: string;
  onSelect: (v: any) => void;
  fmt?: (v: any) => string;
}

function WheelRow({ label, items, selected, accent, onSelect, fmt }: WheelRowProps) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <Text style={{ fontSize: 10, color: "#64748b", marginBottom: 4 }}>{label}</Text>
      <ScrollView style={{ height: 180 }} showsVerticalScrollIndicator={false}>
        {items.map((item) => (
          <Pressable
            key={String(item)}
            onPress={() => onSelect(item)}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 8,
              alignItems: "center",
              borderRadius: 8,
              backgroundColor: selected === item ? accent + "22" : "transparent",
            }}
          >
            <Text
              style={{
                fontSize: 16,
                fontWeight: selected === item ? "700" : "400",
                color: selected === item ? accent : "#374151",
              }}
            >
              {fmt ? fmt(item) : String(item).padStart(2, "0")}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function NativeDatePicker({ mode, value, accentColor = "#0040a1", minimumDate, onValueChange, onDismiss }: NativeDatePickerProps) {
  const accent = accentColor;
  // Build hour/minute/ampm wheels
  const hours12 = Array.from({ length: 12 }, (_, i) => i + 1); // 1..12
  const minutes = Array.from({ length: 60 }, (_, i) => i);     // 0..59
  const amPmOpts = ["AM", "PM"];

  const toH12 = (h24: number) => ({ h: h24 % 12 === 0 ? 12 : h24 % 12, ampm: h24 < 12 ? "AM" : "PM" });
  const { h: initH, ampm: initAmpm } = toH12(value.getHours());
  const initM = value.getMinutes();

  // Date fields
  const initYear = value.getFullYear();
  const initMonth = value.getMonth(); // 0-based
  const initDay = value.getDate();

  const [selH, setSelH] = React.useState(initH);
  const [selM, setSelM] = React.useState(initM);
  const [selAmpm, setSelAmpm] = React.useState<"AM" | "PM">(initAmpm as "AM" | "PM");

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const years = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() + i);
  const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
  const [selYear, setSelYear] = React.useState(initYear);
  const [selMonth, setSelMonth] = React.useState(initMonth);
  const [selDay, setSelDay] = React.useState(initDay);
  const maxDay = daysInMonth(selYear, selMonth);
  const days = Array.from({ length: maxDay }, (_, i) => i + 1);

  const confirm = () => {
    let result: Date;
    if (mode === "time") {
      result = new Date(value);
      let h24 = selH % 12;
      if (selAmpm === "PM") h24 += 12;
      result.setHours(h24, selM, 0, 0);
    } else {
      result = new Date(selYear, selMonth, Math.min(selDay, maxDay), 0, 0, 0, 0);
      if (minimumDate && result < minimumDate) result = new Date(minimumDate);
    }
    onValueChange({ type: "set" }, result);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => { onDismiss(); }}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center" }} onPress={onDismiss}>
        <Pressable
          style={{
            backgroundColor: "#fff",
            borderRadius: 20,
            padding: 20,
            width: "90%",
            maxWidth: 360,
            elevation: 8,
          }}
          onPress={() => {}}
        >
          <Text style={{ fontSize: 16, fontWeight: "700", color: "#0f172a", marginBottom: 12, textAlign: "center" }}>
            {mode === "time" ? "Select Time" : "Select Date"}
          </Text>
          <View style={{ flexDirection: "row", gap: 4 }}>
            {mode === "time" ? (
              <>
                <WheelRow label="HH" items={hours12} selected={selH} accent={accent} onSelect={setSelH} />
                <WheelRow label="MM" items={minutes} selected={selM} accent={accent} onSelect={setSelM} />
                <WheelRow label="AM/PM" items={amPmOpts} selected={selAmpm} accent={accent} onSelect={setSelAmpm} fmt={(v) => v} />
              </>
            ) : (
              <>
                <WheelRow label="Month" items={months} selected={months[selMonth]!} accent={accent} onSelect={(v) => setSelMonth(months.indexOf(v))} fmt={(v) => v} />
                <WheelRow label="Day" items={days} selected={selDay} accent={accent} onSelect={setSelDay} />
                <WheelRow label="Year" items={years} selected={selYear} accent={accent} onSelect={setSelYear} fmt={(v) => String(v)} />
              </>
            )}
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
            <Pressable onPress={onDismiss} style={{ flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: "#e2e8f0", alignItems: "center" }}>
              <Text style={{ color: "#64748b", fontWeight: "600" }}>Cancel</Text>
            </Pressable>
            <Pressable onPress={confirm} style={{ flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: accent, alignItems: "center" }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>Confirm</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
const DateTimePicker = NativeDatePicker;
import {
  waterScheduleService,
  BackendScheduleItem,
  PlumberUser,
  CalendarOverviewDay,
  SupplyWindowPayload,
} from "../../src/services/waterSchedule.service";
import { getApiErrorMessage } from "../../src/api/client";
import { Ward } from "../../src/data/mockWards";
import { subscribeToWaterEvents } from "../../src/lib/socket";

interface FormWindow {
  id: string;
  startTime: string;
  endTime: string;
  startTimeValue: Date;
  endTimeValue: Date;
  plumberId?: string;
  remarks?: string;
}

const WEEKDAYS = [
  { day: 0, label: "Sun" },
  { day: 1, label: "Mon" },
  { day: 2, label: "Tue" },
  { day: 3, label: "Wed" },
  { day: 4, label: "Thu" },
  { day: 5, label: "Fri" },
  { day: 6, label: "Sat" },
];

export default function WaterScheduleManagementRoute() {
  const { user } = useAuth();
  const roleName = user?.role?.name?.trim().toUpperCase() || "";
  const isEngineerOrAdmin = roleName === "ENGINEER" || roleName === "ADMIN";

  if (!isEngineerOrAdmin) {
    return <WaterScheduleScreen />;
  }

  return <WaterScheduleManagementScreen />;
}

function WaterScheduleManagementScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // Wards, Plumbers and Schedules from API
  const [wards, setWards] = useState<Ward[]>([]);
  const [plumbers, setPlumbers] = useState<PlumberUser[]>([]);
  const [schedules, setSchedules] = useState<BackendScheduleItem[]>([]);
  const [calendarDays, setCalendarDays] = useState<CalendarOverviewDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Selected date for viewing schedules (defaults to today)
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [filterWardId, setFilterWardId] = useState<string>("");

  // Form State
  const [selectedWard, setSelectedWard] = useState<Ward | null>(null);
  const [selectedPlumber, setSelectedPlumber] = useState<PlumberUser | null>(null);
  const [formStartDate, setFormStartDate] = useState(todayIso);
  const [formDisplayStartDate, setFormDisplayStartDate] = useState(
    now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  );
  const [formEndDate, setFormEndDate] = useState<string>("");
  const [formDisplayEndDate, setFormDisplayEndDate] = useState<string>("");
  const [selectedWeekdays, setSelectedWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);

  // Multiple daily supply time windows (supports 1, 2, 3 or more windows)
  const createDefaultWindow = (startH: number, startM: number, endH: number, endM: number): FormWindow => {
    const s = new Date();
    s.setHours(startH, startM, 0, 0);
    const e = new Date();
    e.setHours(endH, endM, 0, 0);
    return {
      id: Math.random().toString(36).substring(2, 9),
      startTime: toTime12h(s),
      endTime: toTime12h(e),
      startTimeValue: s,
      endTimeValue: e,
      remarks: "",
    };
  };

  const [windows, setWindows] = useState<FormWindow[]>([
    createDefaultWindow(6, 0, 7, 30),
  ]);

  const [generalRemarks, setGeneralRemarks] = useState("");
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);

  // Picker States
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [activeWindowPicker, setActiveWindowPicker] = useState<{
    windowId: string;
    type: "start" | "end";
  } | null>(null);

  const [showWardPicker, setShowWardPicker] = useState(false);
  const [showPlumberPicker, setShowPlumberPicker] = useState(false);
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"All" | "SCHEDULED" | "ONGOING" | "COMPLETED" | "CANCELLED">("All");

  // Reschedule Modal State
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [rescheduleItem, setRescheduleItem] = useState<BackendScheduleItem | null>(null);
  const [rescheduleStartTime, setRescheduleStartTime] = useState("06:00 AM");
  const [rescheduleEndTime, setRescheduleEndTime] = useState("07:30 AM");
  const [rescheduleStartTimePicker, setRescheduleStartTimePicker] = useState(false);
  const [rescheduleEndTimePicker, setRescheduleEndTimePicker] = useState(false);

  // Reassign Plumber Modal State
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [reassignItem, setReassignItem] = useState<BackendScheduleItem | null>(null);
  const [targetReassignPlumber, setTargetReassignPlumber] = useState<PlumberUser | null>(null);
  const [reassignSubmitting, setReassignSubmitting] = useState(false);

  // ── Helpers ───────────────────────────────────────────────────────────────

  function toIsoDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function toDisplayDate(d: Date): string {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function toTime12h(d: Date): string {
    return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  }

  function parseTime12h(timeStr: string): Date {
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
  }

  function parseTimeToMinutes(timeStr: string): number {
    const d = parseTime12h(timeStr);
    return d.getHours() * 60 + d.getMinutes();
  }

  // ── Load Data ─────────────────────────────────────────────────────────────

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [fetchedWards, fetchedPlumbers, fetchedOverview, fetchedSchedules] = await Promise.all([
        waterScheduleService.getWards(),
        waterScheduleService.getPlumbers(),
        waterScheduleService.getCalendarOverview({
          wardId: filterWardId || undefined,
        }),
        waterScheduleService.fetchSchedules({
          date: selectedDate,
          wardId: filterWardId || undefined,
          status: filterStatus === "All" ? undefined : filterStatus,
        }),
      ]);

      setWards(fetchedWards);
      if (fetchedWards.length > 0 && !selectedWard) {
        setSelectedWard(fetchedWards[4] || fetchedWards[0] || null);
      }
      setPlumbers(fetchedPlumbers);
      if (fetchedPlumbers.length > 0 && !selectedPlumber) {
        setSelectedPlumber(fetchedPlumbers[0] || null);
      }
      setCalendarDays(fetchedOverview);
      setSchedules(fetchedSchedules);
    } catch (err) {
      console.error("Failed to load schedule data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, filterWardId, filterStatus, selectedWard, selectedPlumber]);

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

  // ── Multi-Window Form Operations ──────────────────────────────────────────

  const handleAddWindow = () => {
    // Add additional window staggered from previous
    const lastWin = windows[windows.length - 1];
    let nextStartH = 12;
    let nextEndH = 13;
    if (lastWin) {
      const lastEndH = lastWin.endTimeValue.getHours();
      nextStartH = (lastEndH + 2) % 24;
      nextEndH = (nextStartH + 1) % 24;
    }
    setWindows((prev) => [...prev, createDefaultWindow(nextStartH, 0, nextEndH, 30)]);
  };

  const handleRemoveWindow = (id: string) => {
    if (windows.length <= 1) {
      Alert.alert("Required", "At least one daily water supply window is required.");
      return;
    }
    setWindows((prev) => prev.filter((w) => w.id !== id));
  };

  const handleToggleWeekday = (day: number) => {
    setSelectedWeekdays((prev) => {
      if (prev.includes(day)) {
        if (prev.length <= 1) {
          Alert.alert("Validation", "At least one day of the week must be selected.");
          return prev;
        }
        return prev.filter((d) => d !== day);
      } else {
        return [...prev, day].sort();
      }
    });
  };

  // ── Form Reset Function ───────────────────────────────────────────────────

  const resetForm = () => {
    const curNow = new Date();
    setFormStartDate(toIsoDate(curNow));
    setFormDisplayStartDate(toDisplayDate(curNow));
    setFormEndDate("");
    setFormDisplayEndDate("");
    setSelectedWeekdays([0, 1, 2, 3, 4, 5, 6]);
    setWindows([createDefaultWindow(6, 0, 7, 30)]);
    setGeneralRemarks("");
    setEditingScheduleId(null);
  };

  // ── Handle Save Schedule ──────────────────────────────────────────────────

  const handleSaveSchedule = async () => {
    if (!selectedWard) {
      Alert.alert("Missing Ward", "Please select a municipal ward.");
      return;
    }
    if (!selectedPlumber) {
      Alert.alert("Missing Assigned Plumber", "Please select an assigned field plumber.");
      return;
    }

    // Validate each window: end > start
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i]!;
      const startMins = parseTimeToMinutes(w.startTime);
      const endMins = parseTimeToMinutes(w.endTime);
      if (endMins <= startMins) {
        Alert.alert(
          "Invalid Timing",
          `Window ${i + 1} (${w.startTime} - ${w.endTime}): End time must be later than start time.`
        );
        return;
      }
    }

    // Validate no overlapping windows
    for (let i = 0; i < windows.length; i++) {
      const w1 = windows[i]!;
      const start1 = parseTimeToMinutes(w1.startTime);
      const end1 = parseTimeToMinutes(w1.endTime);
      for (let j = i + 1; j < windows.length; j++) {
        const w2 = windows[j]!;
        const start2 = parseTimeToMinutes(w2.startTime);
        const end2 = parseTimeToMinutes(w2.endTime);
        if (start1 < end2 && start2 < end1) {
          Alert.alert(
            "Overlapping Windows",
            `Window ${i + 1} (${w1.startTime} - ${w1.endTime}) overlaps with Window ${j + 1} (${w2.startTime} - ${w2.endTime}).`
          );
          return;
        }
      }
    }

    // Submit payload
    try {
      setSubmitting(true);
      const payloadWindows: SupplyWindowPayload[] = windows.map((w) => ({
        startTime: w.startTime,
        endTime: w.endTime,
        plumberId: w.plumberId || selectedPlumber.id,
        remarks: w.remarks || undefined,
      }));

      await waterScheduleService.createSchedule({
        wardId: selectedWard.id,
        startDate: formStartDate,
        endDate: formEndDate || undefined,
        daysOfWeek: selectedWeekdays,
        windows: payloadWindows,
        defaultPlumberId: selectedPlumber.id,
        remarks: generalRemarks.trim() || undefined,
      });

      Alert.alert(
        "Schedule Configured & Published",
        `Water supply pattern (${windows.length} daily window${windows.length > 1 ? "s" : ""}) published for ${selectedWard.name}.`
      );

      // Requirement: Reset all form fields, clear extra windows, and refresh
      resetForm();
      loadData();
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to create schedule.");
      Alert.alert("Scheduling Conflict / Error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Handle Reschedule Modal Confirmation ──────────────────────────────────

  const handleOpenReschedule = (item: BackendScheduleItem) => {
    setRescheduleItem(item);
    setRescheduleStartTime(item.startTime);
    setRescheduleEndTime(item.endTime);
    setRescheduleReason("");
    setShowRescheduleModal(true);
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleItem) return;
    if (!rescheduleReason.trim()) {
      Alert.alert("Reason Required", "Please provide an operational rescheduling reason.");
      return;
    }

    const startMins = parseTimeToMinutes(rescheduleStartTime);
    const endMins = parseTimeToMinutes(rescheduleEndTime);
    if (endMins <= startMins) {
      Alert.alert("Invalid Timing", "Revised end time must be later than start time.");
      return;
    }

    try {
      setSubmitting(true);
      await waterScheduleService.rescheduleSchedule(rescheduleItem.id, {
        newStartTime: rescheduleStartTime,
        newEndTime: rescheduleEndTime,
        reason: rescheduleReason.trim(),
        newDate: rescheduleItem.scheduledDate,
      });

      Alert.alert(
        "Date Rescheduled",
        `Revised timings (${rescheduleStartTime} - ${rescheduleEndTime}) published for ${rescheduleItem.wardName} on ${rescheduleItem.scheduledDate}.`
      );
      setShowRescheduleModal(false);
      setRescheduleItem(null);
      setRescheduleReason("");
      loadData();
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to reschedule.");
      Alert.alert("Reschedule Failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Handle Cancel Schedule ────────────────────────────────────────────────

  const handleCancelSchedule = (item: BackendScheduleItem) => {
    Alert.alert(
      "Cancel Water Supply Window",
      `Are you sure you want to cancel the supply window for ${item.wardName} (${item.startTime} - ${item.endTime}) on ${item.scheduledDate}?`,
      [
        { text: "No, Keep Schedule", style: "cancel" },
        {
          text: "Yes, Cancel Window",
          style: "destructive",
          onPress: async () => {
            try {
              setSubmitting(true);
              await waterScheduleService.cancelSchedule(item.id, {
                reason: "Cancelled by Municipal Engineer due to field conditions",
              });
              Alert.alert("Schedule Cancelled", `The supply window for ${item.wardName} has been cancelled.`);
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

  const handleOpenReassign = (item: BackendScheduleItem) => {
    setReassignItem(item);
    const currentPlumberId = item.dispatch.plumber?.id;
    const current = plumbers.find((p) => p.id === currentPlumberId) ?? null;
    setTargetReassignPlumber(current);
    setShowReassignModal(true);
  };

  const handleConfirmReassign = async () => {
    if (!reassignItem || !targetReassignPlumber) {
      Alert.alert("Plumber Required", "Please select a plumber from the list to assign to this window.");
      return;
    }
    setReassignSubmitting(true);
    try {
      const targetId = reassignItem.ruleId || reassignItem.id;
      await waterScheduleService.reassignRulePlumber(targetId, targetReassignPlumber.id);
      Alert.alert(
        "Plumber Reassigned",
        `Assigned plumber successfully changed to ${targetReassignPlumber.fullname}. The schedule will now reflect on their dashboard.`
      );
      setShowReassignModal(false);
      setReassignItem(null);
      setTargetReassignPlumber(null);
      void loadData();
    } catch (err) {
      Alert.alert("Unable to reassign plumber", getApiErrorMessage(err));
    } finally {
      setReassignSubmitting(false);
    }
  };

  // ── Date & Time Picker Handlers ───────────────────────────────────────────

  const handleStartDateChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    setFormStartDate(toIsoDate(selected));
    setFormDisplayStartDate(toDisplayDate(selected));
    setShowStartDatePicker(false);
  };

  const handleEndDateChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    setFormEndDate(toIsoDate(selected));
    setFormDisplayEndDate(toDisplayDate(selected));
    setShowEndDatePicker(false);
  };

  const handleWindowTimeChange = (_event: DateTimePickerChangeEvent, selected: Date) => {
    if (!activeWindowPicker) return;
    const { windowId, type } = activeWindowPicker;

    setWindows((prev) =>
      prev.map((w) => {
        if (w.id !== windowId) return w;
        if (type === "start") {
          return {
            ...w,
            startTime: toTime12h(selected),
            startTimeValue: selected,
          };
        } else {
          return {
            ...w,
            endTime: toTime12h(selected),
            endTimeValue: selected,
          };
        }
      })
    );
    setActiveWindowPicker(null);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <Text style={styles.brandTitle} numberOfLines={1}>
          Municipal Services • Water Dept
        </Text>
        <Pressable
          style={styles.bellBtn}
          onPress={() => router.push("/(employee)/notifications" as any)}
        >
          <Bell size={20} color="#0f172a" strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 80, 100) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Title */}
        <View style={styles.headerSection}>
          <Text style={styles.pageTitle}>Water Schedule Management</Text>
          <Text style={styles.pageSubtitle}>
            Configure reusable ward water supply timings, manage multi-window release schedules,
            and apply date-specific exceptions without creating cluttered daily duplicates.
          </Text>
        </View>

        {/* ── 1. Schedule Creator Card ── */}
        <View style={styles.editorCard}>
          <View style={styles.cardHeaderRow}>
            <Droplets size={20} color="#0040a1" strokeWidth={2.2} />
            <Text style={styles.cardHeaderTitle}>
              Configure Ward Supply Timings
            </Text>
          </View>

          {/* Ward Selector */}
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

          {/* Assigned Plumber Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Default Assigned Plumber</Text>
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

          {/* Recurrence Period (Start Date & Optional End Date) */}
          <View style={styles.timeRow}>
            <View style={[styles.inputGroup, styles.timeField]}>
              <Text style={styles.inputLabel}>Effective Start Date</Text>
              <Pressable
                style={styles.iconInputWrap}
                onPress={() => setShowStartDatePicker(true)}
              >
                <Text style={styles.iconInputText}>{formDisplayStartDate}</Text>
                <Calendar size={16} color="#0040a1" />
              </Pressable>
            </View>

            <View style={[styles.inputGroup, styles.timeField]}>
              <Text style={styles.inputLabel}>End Date (Optional)</Text>
              <Pressable
                style={styles.iconInputWrap}
                onPress={() => setShowEndDatePicker(true)}
              >
                <Text style={styles.iconInputText}>
                  {formDisplayEndDate || "Ongoing"}
                </Text>
                <Calendar size={16} color="#64748b" />
              </Pressable>
            </View>
          </View>

          {/* Weekday Selector */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Applicable Weekdays</Text>
            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((w) => {
                const isSelected = selectedWeekdays.includes(w.day);
                return (
                  <Pressable
                    key={w.day}
                    style={[styles.weekdayChip, isSelected && styles.weekdayChipSelected]}
                    onPress={() => handleToggleWeekday(w.day)}
                  >
                    <Text
                      style={[styles.weekdayChipText, isSelected && styles.weekdayChipTextSelected]}
                    >
                      {w.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Daily Supply Windows (Supports 1, 2, 3 or more windows) */}
          <View style={styles.windowsSection}>
            <View style={styles.windowsHeaderRow}>
              <Text style={[styles.inputLabel, styles.windowsHeaderLabel]}>
                Daily Supply Windows ({windows.length} configured)
              </Text>
              <Pressable style={styles.addWindowBtn} onPress={handleAddWindow}>
                <Plus size={14} color="#0040a1" />
                <Text style={styles.addWindowBtnText}>Add Window</Text>
              </Pressable>
            </View>

            {windows.map((win, idx) => (
              <View key={win.id} style={styles.windowCard}>
                <View style={styles.windowCardHeader}>
                  <Text style={styles.windowCardTitle}>Window {idx + 1}</Text>
                  {windows.length > 1 && (
                    <Pressable
                      style={styles.removeWindowBtn}
                      onPress={() => handleRemoveWindow(win.id)}
                    >
                      <Trash2 size={15} color="#dc2626" />
                    </Pressable>
                  )}
                </View>

                <View style={styles.timeRow}>
                  <View style={[styles.inputGroup, styles.timeField]}>
                    <Text style={styles.subInputLabel}>Start Time</Text>
                    <Pressable
                      style={styles.iconInputWrap}
                      onPress={() =>
                        setActiveWindowPicker({ windowId: win.id, type: "start" })
                      }
                    >
                      <Text style={styles.iconInputText}>{win.startTime}</Text>
                      <Clock size={16} color="#0040a1" />
                    </Pressable>
                  </View>

                  <View style={[styles.inputGroup, styles.timeField]}>
                    <Text style={styles.subInputLabel}>End Time</Text>
                    <Pressable
                      style={styles.iconInputWrap}
                      onPress={() =>
                        setActiveWindowPicker({ windowId: win.id, type: "end" })
                      }
                    >
                      <Text style={styles.iconInputText}>{win.endTime}</Text>
                      <Clock size={16} color="#0040a1" />
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>

          {/* Remarks */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Operational Remarks (Optional)</Text>
            <TextInput
              style={styles.remarksInput}
              placeholder="e.g. Gravity feeder supply for Sector 15"
              placeholderTextColor="#94a3b8"
              value={generalRemarks}
              onChangeText={setGeneralRemarks}
            />
          </View>

          {/* Action Buttons */}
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
                  <Text style={styles.saveScheduleText}>Publish Supply Pattern</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* ── 2. Calendar-Based Schedule Display ── */}
        <View style={styles.calendarSectionCard}>
          <View style={styles.calendarSectionHeader}>
            <View style={styles.calendarTitleRow}>
              <Calendar size={20} color="#0040a1" strokeWidth={2.2} />
              <Text style={styles.calendarSectionTitle}>Schedule Calendar</Text>
            </View>
            <Pressable style={styles.filterBtn} onPress={() => setShowFilterModal(true)}>
              <Filter size={16} color="#0040a1" />
              <Text style={styles.filterBtnText}>
                {filterWardId ? "Filtered" : "All Wards"}
              </Text>
            </Pressable>
          </View>

          <Text style={styles.calendarSectionSubtitle}>
            Select a date to inspect active supply windows and date-specific exceptions for that date.
          </Text>

          {/* Horizontal Date Navigation Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.calendarBarContent}
          >
            {calendarDays.map((item) => {
              const isSelected = item.dateKey === selectedDate;
              const isToday = item.dateKey === todayIso;

              return (
                <Pressable
                  key={item.dateKey}
                  style={[
                    styles.calDateChip,
                    isSelected && styles.calDateChipSelected,
                    isToday && !isSelected && styles.calDateChipToday,
                  ]}
                  onPress={() => setSelectedDate(item.dateKey)}
                >
                  <Text
                    style={[
                      styles.calDateChipDay,
                      isSelected && styles.calDateChipDaySelected,
                      isToday && !isSelected && styles.calDateChipDayToday,
                    ]}
                  >
                    {isToday ? "TODAY" : item.dayLabel}
                  </Text>
                  <Text
                    style={[
                      styles.calDateChipDisplay,
                      isSelected && styles.calDateChipDisplaySelected,
                    ]}
                  >
                    {item.dateDisplay}
                  </Text>
                  {item.hasSchedule ? (
                    <View
                      style={[
                        styles.calMarkerDot,
                        isSelected
                          ? styles.calMarkerDotSelected
                          : item.hasDisruption
                          ? styles.calMarkerDotAlert
                          : styles.calMarkerDotNormal,
                      ]}
                    />
                  ) : (
                    <View style={styles.calMarkerPlaceholder} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>

          {/* ── Selected Date Schedule List ── */}
          <View style={styles.selectedDateDetailsHeader}>
            <Text style={styles.selectedDateHeading}>
              Supply Windows for {selectedDate} ({schedules.length})
            </Text>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color="#0040a1" size="small" />
              <Text style={styles.loadingText}>Loading schedule windows...</Text>
            </View>
          ) : schedules.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                No water supply windows scheduled for {selectedDate}.
              </Text>
            </View>
          ) : (
            <View style={styles.schedulesList}>
              {schedules.map((item) => {
                const isCancelled = item.status === "CANCELLED";
                const isOngoing = item.status === "ONGOING";
                const isCompleted = item.status === "COMPLETED";

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.scheduleCard,
                      isCancelled && styles.scheduleCardCancelled,
                    ]}
                  >
                    <View style={styles.cardTopRow}>
                      <View
                        style={[
                          styles.cardIconCircle,
                          isCancelled
                            ? styles.iconCircleCancelled
                            : isCompleted
                            ? styles.iconCircleCompleted
                            : styles.iconCircleActive,
                        ]}
                      >
                        {isCancelled ? (
                          <Ban size={18} color="#dc2626" />
                        ) : isOngoing ? (
                          <Activity size={18} color="#16a34a" />
                        ) : (
                          <Map size={18} color="#0040a1" />
                        )}
                      </View>

                      <View style={styles.cardInfo}>
                        <Text style={styles.cardWardName}>{item.wardName}</Text>
                        <Text style={styles.cardArea}>
                          {item.wardDescription || item.wardName}
                        </Text>
                        <View style={styles.cardTimeRow}>
                          <Clock size={13} color="#475569" />
                          <Text style={styles.cardTimeText}>
                            {item.startTime} - {item.endTime} ({item.duration})
                          </Text>
                        </View>
                      </View>
                    </View>

                    {/* Status Separation: Planned Schedule Status vs Field Dispatch Status */}
                    <View style={styles.statusSection}>
                      <View style={styles.statusRow}>
                        <Text style={styles.statusLabel}>Schedule Status:</Text>
                        <View
                          style={[
                            styles.badge,
                            isOngoing
                              ? styles.badgeOngoing
                              : item.status === "SCHEDULED"
                              ? styles.badgeActive
                              : isCancelled
                              ? styles.badgeCancelled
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
                                ? styles.badgeTextCancelled
                                : styles.badgeTextCompleted,
                            ]}
                          >
                            {item.status}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.statusRow}>
                        <Text style={styles.statusLabel}>Field Dispatch:</Text>
                        <Text
                          style={[
                            styles.dispatchValue,
                            item.dispatch.dispatchStatus === "COMPLETED" && styles.dispatchCompleted,
                            item.dispatch.dispatchStatus === "DISPATCHED" && styles.dispatchStarted,
                          ]}
                        >
                          {item.dispatch.statusLabel}
                        </Text>
                      </View>

                      {item.dispatch.plumber && (
                        <View style={styles.statusRow}>
                          <Text style={styles.statusLabel}>Assigned Plumber:</Text>
                          <Text style={styles.plumberValue}>{item.dispatch.plumber.fullname}</Text>
                        </View>
                      )}

                      {item.rescheduleReason && (
                        <View style={styles.reasonNotice}>
                          <AlertTriangle size={13} color="#b45309" />
                          <Text style={styles.reasonText}>
                            Exception Notice: {item.rescheduleReason}
                          </Text>
                        </View>
                      )}
                    </View>

                    {/* Operational Actions */}
                    {!isCancelled && !isCompleted && (
                      <View style={styles.cardActionsRow}>
                        <Pressable
                          style={styles.rescheduleBtn}
                          onPress={() => handleOpenReschedule(item)}
                        >
                          <Text style={styles.rescheduleBtnText}>Reschedule Date</Text>
                        </Pressable>

                        <Pressable
                          style={styles.reassignBtn}
                          onPress={() => handleOpenReassign(item)}
                        >
                          <Text style={styles.reassignBtnText}>Reassign Plumber</Text>
                        </Pressable>

                        <Pressable
                          style={styles.cancelBtn}
                          onPress={() => handleCancelSchedule(item)}
                        >
                          <Text style={styles.cancelBtnText}>Cancel</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ── Native Pickers ── */}
      {showStartDatePicker && (
        <DateTimePicker
          mode="date"
          value={now}
          accentColor="#0040a1"
          onValueChange={handleStartDateChange}
          onDismiss={() => setShowStartDatePicker(false)}
        />
      )}

      {showEndDatePicker && (
        <DateTimePicker
          mode="date"
          value={now}
          minimumDate={now}
          accentColor="#0040a1"
          onValueChange={handleEndDateChange}
          onDismiss={() => setShowEndDatePicker(false)}
        />
      )}

      {activeWindowPicker && (
        <DateTimePicker
          mode="time"
          value={
            activeWindowPicker.type === "start"
              ? windows.find((w) => w.id === activeWindowPicker.windowId)?.startTimeValue || now
              : windows.find((w) => w.id === activeWindowPicker.windowId)?.endTimeValue || now
          }
          accentColor="#0040a1"
          onValueChange={handleWindowTimeChange}
          onDismiss={() => setActiveWindowPicker(null)}
        />
      )}

      {/* Ward Selector Modal */}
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
          </View>
        </Pressable>
      </Modal>

      {/* Reschedule Modal */}
      <Modal visible={showRescheduleModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.rescheduleModalCard}>
            <Text style={styles.rescheduleModalTitle}>Reschedule Water Supply</Text>
            <Text style={styles.rescheduleModalSubtitle}>
              Publish revised timings for {rescheduleItem?.wardName} on {rescheduleItem?.scheduledDate}.
              A mandatory operational reason is required for citizen notice.
            </Text>

            <View style={styles.timeRow}>
              <View style={[styles.inputGroup, styles.timeField]}>
                <Text style={styles.inputLabel}>Revised Start Time</Text>
                <Pressable
                  style={styles.iconInputWrap}
                  onPress={() => setRescheduleStartTimePicker(true)}
                >
                  <Text style={styles.iconInputText}>{rescheduleStartTime}</Text>
                  <Clock size={16} color="#0040a1" />
                </Pressable>
              </View>

              <View style={[styles.inputGroup, styles.timeField]}>
                <Text style={styles.inputLabel}>Revised End Time</Text>
                <Pressable
                  style={styles.iconInputWrap}
                  onPress={() => setRescheduleEndTimePicker(true)}
                >
                  <Text style={styles.iconInputText}>{rescheduleEndTime}</Text>
                  <Clock size={16} color="#0040a1" />
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Operational Reason (Mandatory)</Text>
              <TextInput
                style={styles.rescheduleInput}
                placeholder="e.g. Feeder line maintenance delayed pressure buildup"
                placeholderTextColor="#94a3b8"
                value={rescheduleReason}
                onChangeText={setRescheduleReason}
                multiline
              />
            </View>

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowRescheduleModal(false)}
                disabled={submitting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={styles.modalSubmitBtn}
                onPress={handleConfirmReschedule}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.modalSubmitText}>Publish Revision</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Reassign Plumber Modal ── */}
      <Modal
        visible={showReassignModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!reassignSubmitting) setShowReassignModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Wrench size={18} color="#0040a1" />
                <Text style={styles.modalTitle}>Reassign Field Plumber</Text>
              </View>
              <Pressable
                onPress={() => !reassignSubmitting && setShowReassignModal(false)}
                hitSlop={8}
              >
                <X size={18} color="#64748b" />
              </Pressable>
            </View>

            {reassignItem && (
              <View style={styles.reassignInfoCard}>
                <Text style={styles.reassignInfoWard}>
                  {reassignItem.wardName} ({reassignItem.startTime} – {reassignItem.endTime})
                </Text>
                <Text style={styles.reassignInfoDesc}>
                  Select the municipal plumber responsible for valve operations. The previous plumber will be unassigned immediately.
                </Text>
              </View>
            )}

            <Text style={styles.inputLabel}>Available Plumbers</Text>
            <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
              {plumbers.map((p) => {
                const isSelected = targetReassignPlumber?.id === p.id;
                return (
                  <Pressable
                    key={p.id}
                    style={[
                      styles.plumberOptionRow,
                      isSelected && styles.plumberOptionRowSelected,
                    ]}
                    onPress={() => setTargetReassignPlumber(p)}
                  >
                    <View style={styles.plumberOptionLeft}>
                      <View
                        style={[
                          styles.plumberAvatar,
                          isSelected && styles.plumberAvatarSelected,
                        ]}
                      >
                        <Wrench size={14} color={isSelected ? "#ffffff" : "#0040a1"} />
                      </View>
                      <View>
                        <Text
                          style={[
                            styles.plumberOptionName,
                            isSelected && styles.plumberOptionNameSelected,
                          ]}
                        >
                          {p.fullname}
                        </Text>
                        <Text style={styles.plumberOptionPhone}>
                          {p.mobile_no || p.employeeId || p.email}
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Check size={16} color="#0040a1" strokeWidth={2.5} />}
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.modalActionsRow}>
              <Pressable
                style={styles.modalCancelBtn}
                onPress={() => setShowReassignModal(false)}
                disabled={reassignSubmitting}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalSubmitBtn,
                  !targetReassignPlumber && { backgroundColor: "#94a3b8" },
                ]}
                onPress={handleConfirmReassign}
                disabled={reassignSubmitting || !targetReassignPlumber}
              >
                {reassignSubmitting ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <Text style={styles.modalSubmitText}>Confirm Reassignment</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reschedule Time Pickers */}
      {rescheduleStartTimePicker && (
        <DateTimePicker
          mode="time"
          value={parseTime12h(rescheduleStartTime)}
          accentColor="#0040a1"
          onValueChange={(_e, d) => {
            setRescheduleStartTime(toTime12h(d));
            setRescheduleStartTimePicker(false);
          }}
          onDismiss={() => setRescheduleStartTimePicker(false)}
        />
      )}

      {rescheduleEndTimePicker && (
        <DateTimePicker
          mode="time"
          value={parseTime12h(rescheduleEndTime)}
          accentColor="#0040a1"
          onValueChange={(_e, d) => {
            setRescheduleEndTime(toTime12h(d));
            setRescheduleEndTimePicker(false);
          }}
          onDismiss={() => setRescheduleEndTimePicker(false)}
        />
      )}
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
  brandTitle: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
    fontSize: 16,
    fontWeight: "700",
    color: "#0040a1",
  },
  bellBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 16 },

  headerSection: { gap: 4 },
  pageTitle: { fontSize: 24, fontWeight: "800", color: "#0f172a" },
  pageSubtitle: { fontSize: 13, color: "#475569", lineHeight: 18 },

  // Editor Card
  editorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  cardHeaderTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },

  inputGroup: { gap: 6 },
  inputLabel: { fontSize: 12, fontWeight: "700", color: "#334155" },
  subInputLabel: { fontSize: 11, fontWeight: "600", color: "#64748b" },

  selectBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#f8fafc",
  },
  selectBoxText: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
    fontSize: 13,
    color: "#0f172a",
    fontWeight: "600",
  },

  timeRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  timeField: { flex: 1, minWidth: 130 },
  iconInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: "#f8fafc",
  },
  iconInputText: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
    fontSize: 13,
    color: "#0f172a",
    fontWeight: "600",
  },

  // Weekday Chips
  weekdayRow: { flexDirection: "row", gap: 6 },
  weekdayChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  weekdayChipSelected: {
    backgroundColor: "#0040a1",
    borderColor: "#0040a1",
  },
  weekdayChipText: { fontSize: 11, fontWeight: "700", color: "#64748b" },
  weekdayChipTextSelected: { color: "#ffffff" },

  // Multi-Windows
  windowsSection: { gap: 10, marginTop: 4 },
  windowsHeaderRow: {
    alignItems: "stretch",
    gap: 8,
  },
  windowsHeaderLabel: { flex: 1 },
  addWindowBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
    gap: 4,
    backgroundColor: "#e0e7ff",
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
  },
  addWindowBtnText: { fontSize: 12, fontWeight: "700", color: "#0040a1" },

  windowCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
    gap: 8,
  },
  windowCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  windowCardTitle: { fontSize: 12, fontWeight: "700", color: "#1e293b" },
  removeWindowBtn: { padding: 4 },

  remarksInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#0f172a",
    backgroundColor: "#f8fafc",
  },

  editorButtons: { marginTop: 4 },
  saveScheduleBtn: {
    backgroundColor: "#0040a1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 10,
  },
  btnDisabled: { opacity: 0.6 },
  saveScheduleText: { fontSize: 14, fontWeight: "700", color: "#ffffff" },

  // Calendar Section
  calendarSectionCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    gap: 12,
  },
  calendarSectionHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  calendarTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 180,
    gap: 8,
  },
  calendarSectionTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  calendarSectionSubtitle: { fontSize: 12, color: "#64748b", lineHeight: 17 },
  filterBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: "#eff6ff",
  },
  filterBtnText: { fontSize: 12, fontWeight: "700", color: "#0040a1" },

  calendarBarContent: { gap: 8, paddingVertical: 4 },
  calDateChip: {
    width: 66,
    height: 70,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  calDateChipToday: {
    borderColor: "#0040a1",
    borderWidth: 1.5,
  },
  calDateChipSelected: {
    backgroundColor: "#0040a1",
    borderColor: "#0040a1",
  },
  calDateChipDay: { fontSize: 10, fontWeight: "800", color: "#64748b" },
  calDateChipDayToday: { color: "#0040a1" },
  calDateChipDaySelected: { color: "#ffffff" },
  calDateChipDisplay: { fontSize: 13, fontWeight: "800", color: "#0f172a", marginVertical: 2 },
  calDateChipDisplaySelected: { color: "#ffffff" },
  calMarkerDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },
  calMarkerDotSelected: { backgroundColor: "#ffffff" },
  calMarkerDotNormal: { backgroundColor: "#0040a1" },
  calMarkerDotAlert: { backgroundColor: "#dc2626" },
  calMarkerPlaceholder: { width: 5, height: 5, marginTop: 2 },

  selectedDateDetailsHeader: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 12,
  },
  selectedDateHeading: { fontSize: 14, fontWeight: "700", color: "#0f172a" },

  loadingBox: { padding: 20, alignItems: "center", gap: 8 },
  loadingText: { fontSize: 13, color: "#64748b" },
  emptyBox: {
    padding: 24,
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 10,
  },
  emptyText: { fontSize: 13, color: "#64748b", textAlign: "center" },

  schedulesList: { gap: 10 },
  scheduleCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    gap: 10,
  },
  scheduleCardCancelled: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  cardTopRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  cardIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconCircleActive: { backgroundColor: "#dbeafe" },
  iconCircleCompleted: { backgroundColor: "#dcfce7" },
  iconCircleCancelled: { backgroundColor: "#fee2e2" },
  cardInfo: { flex: 1 },
  cardWardName: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
  cardArea: { fontSize: 12, color: "#64748b", marginTop: 1 },
  cardTimeRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
  cardTimeText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },

  statusSection: {
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 8,
    gap: 6,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  statusLabel: { fontSize: 12, color: "#64748b" },
  dispatchValue: {
    flex: 1,
    minWidth: 120,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "600",
    color: "#0369a1",
  },
  dispatchCompleted: { color: "#16a34a", fontWeight: "700" },
  dispatchStarted: { color: "#0284c7", fontWeight: "700" },
  plumberValue: {
    flex: 1,
    minWidth: 120,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "700",
    color: "#0040a1",
  },

  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 5 },
  badgeActive: { backgroundColor: "#dbeafe" },
  badgeOngoing: { backgroundColor: "#dcfce7" },
  badgeCompleted: { backgroundColor: "#f1f5f9" },
  badgeCancelled: { backgroundColor: "#fee2e2" },
  badgeText: { fontSize: 10, fontWeight: "800" },
  badgeTextActive: { color: "#1d4ed8" },
  badgeTextOngoing: { color: "#16a34a" },
  badgeTextCompleted: { color: "#475569" },
  badgeTextCancelled: { color: "#dc2626" },

  reasonNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    padding: 6,
    borderRadius: 6,
    marginTop: 2,
  },
  reasonText: { fontSize: 11, color: "#92400e", fontWeight: "600" },

  cardActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 8,
  },
  rescheduleBtn: {
    flex: 1,
    minWidth: 72,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 6,
    alignItems: "center",
    borderRadius: 6,
    backgroundColor: "#e0e7ff",
  },
  rescheduleBtnText: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    fontWeight: "700",
    color: "#0040a1",
  },
  cancelBtn: {
    flex: 1,
    minWidth: 72,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 6,
    alignItems: "center",
    borderRadius: 6,
    backgroundColor: "#fee2e2",
  },
  cancelBtnText: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    fontWeight: "700",
    color: "#dc2626",
  },
  reassignBtn: {
    flex: 1,
    minWidth: 72,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 6,
    alignItems: "center",
    borderRadius: 6,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
  },
  reassignBtnText: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: "center",
    fontWeight: "700",
    color: "#16a34a",
  },

  reassignInfoCard: {
    backgroundColor: "#f8fafc",
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 4,
  },
  reassignInfoWard: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  reassignInfoDesc: {
    fontSize: 12,
    color: "#64748b",
    lineHeight: 16,
  },
  plumberOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#f1f5f9",
    marginBottom: 6,
    backgroundColor: "#ffffff",
  },
  plumberOptionRowSelected: {
    borderColor: "#0040a1",
    backgroundColor: "#eff6ff",
  },
  plumberOptionLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  plumberAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#e0e7ff",
    alignItems: "center",
    justifyContent: "center",
  },
  plumberAvatarSelected: {
    backgroundColor: "#0040a1",
  },
  plumberOptionName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
  },
  plumberOptionNameSelected: {
    color: "#0040a1",
  },
  plumberOptionPhone: {
    fontSize: 11,
    color: "#64748b",
  },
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
    padding: 20,
    width: "100%",
    maxWidth: 400,
    gap: 12,
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  pickerModal: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 380,
    maxHeight: 480,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
    marginBottom: 12,
  },
  pickerOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  pickerOptionText: { fontSize: 14, color: "#334155" },
  pickerOptionTextActive: { fontWeight: "700", color: "#0040a1" },

  // Reschedule Modal
  rescheduleModalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 22,
    width: "100%",
    maxWidth: 400,
    gap: 14,
  },
  rescheduleModalTitle: { fontSize: 17, fontWeight: "800", color: "#0f172a" },
  rescheduleModalSubtitle: { fontSize: 12, color: "#64748b", lineHeight: 18 },
  rescheduleInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: "#0f172a",
    minHeight: 60,
    textAlignVertical: "top",
  },
  modalActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
    minWidth: 100,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 8,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
  },
  modalCancelText: {
    fontSize: 13,
    textAlign: "center",
    fontWeight: "700",
    color: "#475569",
  },
  modalSubmitBtn: {
    flex: 1,
    minWidth: 100,
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 8,
    alignItems: "center",
    borderRadius: 8,
    backgroundColor: "#0040a1",
  },
  modalSubmitText: {
    fontSize: 13,
    textAlign: "center",
    fontWeight: "700",
    color: "#ffffff",
  },
});
