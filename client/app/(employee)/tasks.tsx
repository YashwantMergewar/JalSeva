import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  MapPin,
  Play,
  Navigation,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Loader,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../../src/context/AuthContext";
import { complaintService, AssignedComplaintRecord } from "../../src/services/complaint.service";
import { getApiErrorMessage } from "../../src/api/client";
import { waterScheduleService, PlumberDispatch } from "../../src/services/waterSchedule.service";
import { EmployeeTask, ComplaintPriority, TaskStatus } from "../../src/services/employee.service";

// ─── Priority Config ──────────────────────────────────────────────────────────
const priorityConfig: Record<
  ComplaintPriority,
  { label: string; bg: string; text: string; borderColor: string }
> = {
  Urgent: { label: "URGENT", bg: "#fee2e2", text: "#991b1b", borderColor: "#dc2626" },
  High: { label: "HIGH", bg: "#fef9c3", text: "#854d0e", borderColor: "#d97706" },
  Medium: { label: "NORMAL", bg: "#8df1e0", text: "#006b5f", borderColor: "#e2e8f0" },
  Low: { label: "NORMAL", bg: "#8df1e0", text: "#006b5f", borderColor: "#e2e8f0" },
};

// ─── Status Pill ─────────────────────────────────────────────────────────────
function StatusPill({ status }: { status: TaskStatus }) {
  const config: Record<TaskStatus, { bg: string; text: string; icon: React.ReactNode }> = {
    Assigned: { bg: "#dbeafe", text: "#1d4ed8", icon: <Clock size={11} color="#1d4ed8" strokeWidth={2} /> },
    Started: { bg: "#8df1e0", text: "#006b5f", icon: <Play size={11} color="#006b5f" strokeWidth={2} /> },
    "In Progress": { bg: "#8df1e0", text: "#006b5f", icon: <Loader size={11} color="#006b5f" strokeWidth={2} /> },
    "Field Report Submitted": { bg: "#ede9fe", text: "#7c3aed", icon: <CheckCircle2 size={11} color="#7c3aed" strokeWidth={2} /> },
    Completed: { bg: "#dcfce7", text: "#166534", icon: <CheckCircle2 size={11} color="#166534" strokeWidth={2} /> },
  };
  const c = config[status] ?? config.Assigned;
  return (
    <View style={[sp.wrap, { backgroundColor: c.bg }]}>
      {c.icon}
      <Text style={[sp.text, { color: c.text }]}>{status}</Text>
    </View>
  );
}
const sp = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  text: { fontSize: 11, fontWeight: "600" },
});

// ─── Task Card ────────────────────────────────────────────────────────────────
function TaskCard({
  task,
  onViewRoute,
  onPress,
}: {
  task: EmployeeTask;
  onViewRoute: () => void;
  onPress: () => void;
}) {
  const pc = priorityConfig[task.priority] ?? priorityConfig.Medium;
  const isUrgent = task.priority === "Urgent" || task.priority === "High";

  return (
    <Pressable
      style={[styles.card, { borderColor: pc.borderColor, borderLeftWidth: 4 }]}
      onPress={onPress}
    >
      {/* Priority Badge */}
      <View style={[styles.priorityBadge, { backgroundColor: pc.bg }]}>
        {isUrgent && (
          <AlertTriangle size={11} color={pc.text} strokeWidth={2.5} />
        )}
        <Text style={[styles.priorityText, { color: pc.text }]}>
          {pc.label}
        </Text>
      </View>

      {/* Urgent icon overlay */}
      {isUrgent && (
        <View style={styles.urgentCorner}>
          <AlertTriangle size={22} color="#dc2626" strokeWidth={1.5} />
        </View>
      )}

      {/* Task info */}
      <Text style={styles.taskType}>{task.type}</Text>
      <Text style={styles.taskId}>ID: {task.complaintNumber}</Text>

      <View style={styles.locationRow}>
        <MapPin size={13} color="#94a3b8" strokeWidth={2} />
        <Text style={styles.locationText} numberOfLines={2}>
          {task.location}
        </Text>
      </View>

      <View style={styles.statusRow}>
        <StatusPill status={task.status} />
      </View>

      {/* Buttons */}
      <View style={styles.btnRow}>
        <Pressable
          style={[styles.routeBtn, { flex: 1 }]}
          onPress={onViewRoute}
        >
          <Navigation size={14} color="#374151" strokeWidth={2} />
          <Text style={styles.routeBtnText}>View Route</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────────────
export default function MyTasksScreen() {
  const { user } = useAuth();
  const roleName = user?.role?.name?.trim().toUpperCase();
  const isPlumber = roleName === "PLUMBER";

  return isPlumber ? <PlumberAssignedTasksScreen /> : <StaffTasksScreen isClerk={roleName === "CLERK"} />;
}

function PlumberAssignedTasksScreen() {
  const router = useRouter();
  const [complaints, setComplaints] = useState<AssignedComplaintRecord[]>([]);
  const [dispatches, setDispatches] = useState<PlumberDispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      const [assigned, scheduled] = await Promise.all([
        complaintService.getAssignedComplaints({ limit: 100 }),
        waterScheduleService.fetchPlumberDispatches({ scope: "all" }),
      ]);
      setComplaints(assigned.assignments);
      setDispatches(scheduled);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadTasks(); }, [loadTasks]);

  const activeComplaints = complaints.filter((task) => task.status !== "COMPLETED" && task.status !== "CANCELLED");
  const activeDispatches = dispatches.filter((task) => task.dispatchStatus !== "COMPLETED" && task.dispatchStatus !== "CANCELLED");

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}><Text style={styles.headerTitle}>Municipal Services</Text></View>
      <View style={styles.pageTitleRow}>
        <View><Text style={styles.pageTitle}>My Assigned Tasks</Text><Text style={styles.pageSubtitle}>Complaint work and water dispatches assigned to you</Text></View>
      </View>
      {loading ? <View style={styles.loadingCenter}><ActivityIndicator size="large" color="#0040a1" /></View> : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void loadTasks(); }} tintColor="#0040a1" />}
        >
          <Text style={styles.plumberSectionTitle}>Complaint assignments ({activeComplaints.length})</Text>
          {activeComplaints.length === 0 ? <Text style={styles.plumberEmpty}>No active complaint assignments.</Text> : activeComplaints.map((assignment) => (
            <Pressable key={assignment.id} style={styles.plumberCard} onPress={() => router.push({ pathname: "/(employee)/complaint-detail" as any, params: { id: assignment.complaint.id } })}>
              <Text style={styles.plumberCardTitle}>{assignment.complaint.category.name}</Text>
              <Text style={styles.plumberCardMeta}>#{assignment.complaint.referenceNumber} · {assignment.assignmentType} · {assignment.status.replace(/_/g, " ")}</Text>
              <Text style={styles.plumberCardText}>{assignment.complaint.locationArea}</Text>
            </Pressable>
          ))}
          <Text style={styles.plumberSectionTitle}>Water dispatches ({activeDispatches.length})</Text>
          {activeDispatches.length === 0 ? <Text style={styles.plumberEmpty}>No active water dispatches.</Text> : activeDispatches.map((dispatch) => (
            <Pressable key={dispatch.id} style={styles.plumberCard} onPress={() => router.push("/(employee)" as any)}>
              <Text style={styles.plumberCardTitle}>{dispatch.schedule.wardName}</Text>
              <Text style={styles.plumberCardMeta}>{dispatch.schedule.scheduledDate} · {dispatch.schedule.startTime}–{dispatch.schedule.endTime}</Text>
              <Text style={styles.plumberCardText}>{dispatch.statusLabel}</Text>
            </Pressable>
          ))}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function StaffTasksScreen({ isClerk }: { isClerk: boolean }) {
  const router = useRouter();
  const [tasks, setTasks] = useState<EmployeeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const today = new Date().toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const loadTasks = useCallback(async () => {
    setLoadError("");
    try {
      const response = isClerk
        ? await complaintService.getClerkComplaints({ limit: 100 })
        : await complaintService.getEngineerComplaints({ limit: 100 });
      const activeComplaints = response.complaints.filter((complaint) =>
        ["PENDING", "ASSIGNED", "IN_PROGRESS", "RETURNED_TO_CLERK"].includes(complaint.status)
      );
      setTasks(activeComplaints.map((complaint) => ({
        id: complaint.id,
        complaintNumber: complaint.referenceNumber,
        type: complaint.category?.name || "Municipal complaint",
        priority: complaint.priority.charAt(0) + complaint.priority.slice(1).toLowerCase() as ComplaintPriority,
        status: (
          complaint.status === "IN_PROGRESS"
            ? "In Progress"
            : complaint.status === "RETURNED_TO_CLERK"
              ? "Field Report Submitted"
              : "Assigned"
        ) as TaskStatus,
        location: complaint.locationArea,
        ward: complaint.ward?.name || "Ward not specified",
        assignedTo: complaint.assignments?.[0]?.assignee?.fullname || "Awaiting assignment",
        scheduledDate: complaint.createdAt,
      })));
    } catch (error) {
      const message = getApiErrorMessage(error, "Unable to load complaints.");
      console.error("[EmployeeTasksScreen] Failed to load complaint tasks:", error);
      setLoadError(message);
      setTasks([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isClerk]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTasks();
  };

  const handleViewRoute = (task: EmployeeTask) => {
    Alert.alert(
      "View Route",
      `Opening navigation to:\n${task.location}, ${task.ward}`,
      [{ text: "OK" }]
    );
  };

  const handleTaskPress = (task: EmployeeTask) => {
    router.push({
      pathname: "/(employee)/complaint-detail" as any,
      params: { id: task.id },
    });
  };

  const urgentCount = tasks.filter(
    (t) => t.priority === "Urgent" || t.priority === "High"
  ).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Municipal Services</Text>
      </View>

      {/* Page Title */}
      <View style={styles.pageTitleRow}>
        <View>
          <Text style={styles.pageTitle}>My Tasks</Text>
          <Text style={styles.pageSubtitle}>Today's schedule</Text>
        </View>
        <Text style={styles.dateText}>{today}</Text>
      </View>

      {/* Summary chips */}
      {!loading && tasks.length > 0 && (
        <View style={styles.summaryRow}>
          <View style={styles.summaryChip}>
            <Text style={styles.summaryChipText}>
              {tasks.length} tasks
            </Text>
          </View>
          {urgentCount > 0 && (
            <View style={[styles.summaryChip, { backgroundColor: "#fee2e2" }]}>
              <AlertTriangle size={11} color="#991b1b" strokeWidth={2.5} />
              <Text style={[styles.summaryChipText, { color: "#991b1b" }]}>
                {urgentCount} urgent
              </Text>
            </View>
          )}
        </View>
      )}

      {loading ? (
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color="#0040a1" />
          <Text style={styles.loadingText}>Loading tasks…</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#0040a1"
            />
          }
        >
          {tasks.length === 0 ? (
            <View style={styles.emptyState}>
              {loadError ? (
                <>
                  <AlertTriangle size={40} color="#dc2626" strokeWidth={1.5} />
                  <Text style={styles.emptyTitle}>Unable to load complaints</Text>
                  <Text style={styles.emptySubtitle}>{loadError}</Text>
                </>
              ) : (
                <>
                  <CheckCircle2 size={48} color="#d1d5db" strokeWidth={1.5} />
                  <Text style={styles.emptyTitle}>All caught up!</Text>
                  <Text style={styles.emptySubtitle}>No active complaints to review.</Text>
                </>
              )}
            </View>
          ) : (
            tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onViewRoute={() => handleViewRoute(task)}
                onPress={() => handleTaskPress(task)}
              />
            ))
          )}

          {/* Field Report CTA */}
          {tasks.some((t) => t.status === "In Progress") && (
            <Pressable
              style={styles.fieldReportCTA}
              onPress={() =>
                router.push({
                  pathname: "/(employee)/field-report" as any,
                  params: { taskId: tasks.find((t) => t.status === "In Progress")?.id },
                })
              }
            >
              <CheckCircle2 size={18} color="#7c3aed" strokeWidth={2} />
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldReportCTATitle}>
                  Submit Field Report
                </Text>
                <Text style={styles.fieldReportCTASub}>
                  You have work in progress. Submit your observations.
                </Text>
              </View>
            </Pressable>
          )}

          <View style={{ height: 24 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },

  header: {
    height: 58,
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: "#0040a1" },

  pageTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  pageTitle: { fontSize: 22, fontWeight: "800", color: "#111827" },
  pageSubtitle: { fontSize: 13, color: "#64748b", marginTop: 2 },
  dateText: { fontSize: 14, fontWeight: "600", color: "#0040a1" },

  summaryRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  summaryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  summaryChipText: { fontSize: 12, fontWeight: "600", color: "#374151" },

  loadingCenter: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
  },
  loadingText: { fontSize: 14, color: "#64748b" },

  scroll: { flex: 1 },
  scrollContent: { padding: 14 },

  emptyState: {
    alignItems: "center",
    paddingVertical: 64,
    gap: 10,
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#374151" },
  emptySubtitle: { fontSize: 14, color: "#94a3b8" },

  // Task Card
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    overflow: "hidden",
    position: "relative",
  },
  priorityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  priorityText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  urgentCorner: {
    position: "absolute",
    top: 12,
    right: 14,
  },
  taskType: { fontSize: 18, fontWeight: "700", color: "#111827", marginBottom: 2 },
  taskId: { fontSize: 13, color: "#64748b", marginBottom: 8 },
  locationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginBottom: 10,
  },
  locationText: { fontSize: 13, color: "#374151", flex: 1, lineHeight: 18 },
  statusRow: { marginBottom: 12 },
  btnRow: { flexDirection: "row", gap: 10 },
  startBtn: {
    flex: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#0040a1",
    borderRadius: 10,
    paddingVertical: 12,
    shadowColor: "#0040a1",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  startBtnText: { fontSize: 14, fontWeight: "700", color: "#ffffff" },
  routeBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: "#f1f5f9",
    borderRadius: 10,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  routeBtnText: { fontSize: 14, fontWeight: "600", color: "#374151" },

  // Field Report CTA
  fieldReportCTA: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#faf5ff",
    borderWidth: 1,
    borderColor: "#e9d5ff",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  fieldReportCTATitle: { fontSize: 14, fontWeight: "700", color: "#7c3aed" },
  fieldReportCTASub: { fontSize: 12, color: "#a78bfa", marginTop: 2, lineHeight: 17 },
  plumberSectionTitle: { fontSize: 15, fontWeight: "700", color: "#334155", marginBottom: 8, marginTop: 8 },
  plumberCard: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 12, padding: 14, marginBottom: 10 },
  plumberCardTitle: { fontSize: 16, fontWeight: "700", color: "#111827" },
  plumberCardMeta: { fontSize: 12, color: "#0040a1", marginTop: 4, fontWeight: "600" },
  plumberCardText: { fontSize: 13, color: "#64748b", marginTop: 6 },
  plumberEmpty: { fontSize: 13, color: "#64748b", marginBottom: 14 },
});
