import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Pressable,
} from "react-native";
import { AppAlert as Alert } from "../components/AppDialog";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Check,
  Shield,
  ArrowDown,
  UserCheck,
  Headphones,
  Settings,
  Trash2,
} from "lucide-react-native";
import CitizenHeader from "../components/CitizenHeader";
import {
  complaintService,
  type ComplaintItem,
  type ComplaintEventItem,
} from "../services/complaint.service";
import { subscribeToComplaintEvents } from "../lib/socket";
import { getApiErrorMessage } from "../api/client";
import ComplaintEvidenceViewer from "../components/ComplaintEvidenceViewer";

function formatEventTitle(eventType: string): string {
  switch (eventType) {
    case "CREATED":
      return "Submitted";
    case "ASSIGNED":
      return "Assigned";
    case "ACCEPTED":
      return "Accepted by Staff";
    case "IN_PROGRESS":
      return "Inspection in Progress";
    case "INSPECTION_SUBMITTED":
      return "Inspection Report Submitted";
    case "ENGINEER_INSTRUCTIONS":
      return "Engineer Instructions Issued";
    case "REPAIR_STARTED":
      return "Repair Started";
    case "REPAIR_COMPLETED":
      return "Repair Completed";
    case "RESOLVED":
      return "Resolved";
    case "REJECTED":
      return "Rejected";
    case "CLOSED":
      return "Closed";
    default:
      return eventType.replace(/_/g, " ");
  }
}

export default function ComplaintDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const complaintId = typeof params.id === "string" ? params.id : "";

  const [complaint, setComplaint] = useState<ComplaintItem | null>(null);
  const [events, setEvents] = useState<ComplaintEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const latestRequestIdRef = React.useRef(0);

  const loadDetails = useCallback(async () => {
    const requestId = ++latestRequestIdRef.current;
    if (!complaintId) {
      setComplaint(null);
      setEvents([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [detail, timeline] = await Promise.all([
        complaintService.getMyComplaintDetail(complaintId),
        complaintService.getComplaintTimeline(complaintId),
      ]);
      if (requestId !== latestRequestIdRef.current) return;
      setComplaint(detail);
      setEvents(timeline);
    } catch (error) {
      if (requestId !== latestRequestIdRef.current) return;
      console.warn("[ComplaintDetailsScreen] Failed to load details:", error);
      setComplaint(null);
      setEvents([]);
    } finally {
      if (requestId === latestRequestIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [complaintId]);

  useEffect(() => {
    setComplaint(null);
    setEvents([]);
    setLoading(true);
    loadDetails();
    const unsubscribe = subscribeToComplaintEvents((_event, payload) => {
      if (payload?.complaintId === complaintId) {
        loadDetails();
      }
    });
    return unsubscribe;
  }, [complaintId, loadDetails]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDetails();
  };

  const canDelete =
    complaint?.status === "PENDING" &&
    (!complaint.assignments || complaint.assignments.length === 0);

  const handleDeletePress = () => {
    if (!complaint || !canDelete || deleting) return;
    Alert.alert(
      "Delete Complaint",
      `Are you sure you want to delete complaint #${complaint.referenceNumber}? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            try {
              await complaintService.deleteMyComplaint(complaint.id);
              Alert.alert("Deleted", "Your complaint has been deleted.", [
                { text: "OK", onPress: () => router.back() },
              ]);
            } catch (err) {
              Alert.alert("Delete Failed", getApiErrorMessage(err));
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (loading || (complaint && complaint.id !== complaintId)) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <CitizenHeader title="Municipal Water" showBack />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
          <ActivityIndicator size="large" color="#0056d2" />
        </View>
      </SafeAreaView>
    );
  }

  if (!complaint) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
        <CitizenHeader title="Municipal Water" showBack />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 24 }}>
          <Text style={styles.complaintHeading}>Complaint not found</Text>
          <Text style={styles.reportedMeta}>Unable to load complaint details.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const reportedDate = new Date(complaint.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const isTerminal =
    complaint.status === "RESOLVED" ||
    complaint.status === "REJECTED" ||
    complaint.status === "CLOSED";

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <CitizenHeader title="Municipal Water" showBack />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#0056d2"]} />
        }
      >
        {/* ── Top Summary Card ── */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.complaintHeading}>#{complaint.referenceNumber}</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {canDelete && (
                <Pressable
                  onPress={handleDeletePress}
                  disabled={deleting}
                  hitSlop={8}
                  style={{ padding: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel="Delete Complaint"
                >
                  <Trash2 size={18} color="#dc2626" strokeWidth={2} />
                </Pressable>
              )}
              <View style={styles.assignedBadge}>
                <UserCheck size={14} color="#ffffff" strokeWidth={2} />
                <Text style={styles.assignedBadgeText}>
                  {complaint.status.replace(/_/g, " ")}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.categoryTitle}>{complaint.category?.name || "Water Issue"}</Text>
          <Text style={styles.reportedMeta}>
            Reported on {reportedDate} at {complaint.locationArea} ({complaint.locationPincode}).
          </Text>
        </View>

        <View style={styles.evidenceCard}>
          <Text style={styles.evidenceHeading}>Complaint Evidence</Text>
          <ComplaintEvidenceViewer attachments={complaint.attachments || []} />
          <Text style={styles.evidenceNote}>
            Evidence stays attached to this complaint and is available to view here.
          </Text>
        </View>

        {/* ── Tracking Progress Section (Dynamic from Backend Events) ── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Tracking Progress</Text>
        </View>
        <View style={styles.sectionDivider} />

        <View style={styles.timelineContainer}>
          {events.map((ev, index) => {
            const isLast = index === events.length - 1;
            const timeStr = new Date(ev.createdAt).toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <View key={ev.id} style={styles.timelineRow}>
                <View style={styles.timelineIconCol}>
                  <View style={styles.circleCompleted}>
                    <Check size={14} color="#ffffff" strokeWidth={3} />
                  </View>
                  {(!isLast || !isTerminal) && <View style={styles.verticalLineActive} />}
                </View>
                <View style={styles.timelineTextCol}>
                  <Text style={styles.stageTitleDone}>{formatEventTitle(ev.eventType)}</Text>
                  <Text style={styles.stageTimestamp}>{timeStr}</Text>
                  {ev.description ? (
                    <View style={styles.dispatchSubCard}>
                      <Text style={styles.dispatchSubCardText}>{ev.description}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}

          {!isTerminal && (
            <View style={styles.timelineRow}>
              <View style={styles.timelineIconCol}>
                <View style={styles.circlePending} />
              </View>
              <View style={styles.timelineTextCol}>
                <Text style={styles.stageTitlePending}>Resolution</Text>
                <Text style={styles.stageTimestampPending}>Pending completion.</Text>
              </View>
            </View>
          )}
        </View>

        {/* ── Escalation Hierarchy (Screenshot 4 Match) ── */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Escalation Hierarchy</Text>
        </View>

        <View style={styles.escalationList}>
          {/* Level 1: Clerk */}
          <View style={styles.levelCard}>
            <View style={styles.levelTag}>
              <Text style={styles.levelTagText}>Level 1</Text>
            </View>
            <View style={styles.levelIconCircle}>
              <Headphones size={22} color="#475569" strokeWidth={1.8} />
            </View>
            <Text style={styles.levelRoleTitle}>Clerk</Text>
            <Text style={styles.levelRoleSubtitle}>Initial Triage</Text>
          </View>

          <View style={styles.arrowWrap}>
            <ArrowDown size={18} color="#0056d2" strokeWidth={2} />
          </View>

          {/* Level 2: Engineer (Active) */}
          <View style={[styles.levelCard, styles.levelCardActive]}>
            <View style={[styles.levelTag, styles.levelTagActive]}>
              <Text style={styles.levelTagTextActive}>Level 2 (Active)</Text>
            </View>
            <View style={[styles.levelIconCircle, styles.levelIconCircleActive]}>
              <Settings size={22} color="#ffffff" strokeWidth={2} />
            </View>
            <Text style={styles.levelRoleTitle}>Engineer</Text>
            <Text style={styles.levelRoleSubtitle}>Field Resolution</Text>
          </View>

          <View style={styles.arrowWrap}>
            <ArrowDown size={18} color="#94a3b8" strokeWidth={2} />
          </View>

          {/* Level 3: Chief Officer */}
          <View style={styles.levelCard}>
            <View style={styles.levelTag}>
              <Text style={styles.levelTagText}>Level 3</Text>
            </View>
            <View style={styles.levelIconCircle}>
              <Shield size={22} color="#475569" strokeWidth={1.8} />
            </View>
            <Text style={styles.levelRoleTitle}>Chief Officer</Text>
            <Text style={styles.levelRoleSubtitle}>Oversight</Text>
          </View>
        </View>

        {/* ── Delete Complaint Section ── */}
        <View style={styles.deleteSection}>
          <Pressable
            style={[
              styles.deleteBtn,
              (!canDelete || deleting) && styles.deleteBtnDisabled,
            ]}
            onPress={handleDeletePress}
            disabled={!canDelete || deleting}
            accessibilityRole="button"
          >
            {deleting ? (
              <ActivityIndicator size="small" color="#dc2626" />
            ) : (
              <>
                <Trash2
                  size={17}
                  color={canDelete ? "#dc2626" : "#94a3b8"}
                  strokeWidth={2}
                />
                <Text
                  style={[
                    styles.deleteBtnText,
                    !canDelete && styles.deleteBtnTextDisabled,
                  ]}
                >
                  Delete Complaint
                </Text>
              </>
            )}
          </Pressable>
          {!canDelete && (
            <Text style={styles.deleteDisabledNote}>
              Delete is disabled once the complaint has been assigned.
            </Text>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  container: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  scrollContent: {
    padding: 16,
  },

  /* Top Summary Card */
  summaryCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  evidenceCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  evidenceHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  evidenceNote: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 8,
  },
  summaryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  complaintHeading: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0f172a",
  },
  assignedBadge: {
    backgroundColor: "#0056d2",
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  assignedBadgeText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },
  categoryTitle: {
    fontSize: 14,
    color: "#0f172a",
    marginBottom: 6,
  },
  reportedMeta: {
    fontSize: 13,
    color: "#64748b",
    lineHeight: 18,
  },

  /* Section Header */
  sectionHeaderRow: {
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0f172a",
  },
  sectionDivider: {
    height: 1,
    backgroundColor: "#e2e8f0",
    marginBottom: 16,
  },

  /* Timeline */
  timelineContainer: {
    paddingLeft: 4,
    marginBottom: 24,
  },
  timelineRow: {
    flexDirection: "row",
    minHeight: 52,
  },
  timelineIconCol: {
    width: 28,
    alignItems: "center",
    marginRight: 14,
  },
  circleCompleted: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  circleActiveOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: "#0040a1",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  circleActiveInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0040a1",
  },
  circlePending: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
  },
  verticalLineActive: {
    width: 2,
    flex: 1,
    backgroundColor: "#0040a1",
    marginVertical: 3,
  },
  verticalLinePending: {
    width: 2,
    flex: 1,
    backgroundColor: "#cbd5e1",
    marginVertical: 3,
  },
  timelineTextCol: {
    flex: 1,
    paddingBottom: 16,
  },
  stageTitleDone: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  stageTitleActive: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0040a1",
  },
  stageTitlePending: {
    fontSize: 14,
    fontWeight: "600",
    color: "#94a3b8",
  },
  stageTimestamp: {
    fontSize: 12,
    color: "#475569",
    marginTop: 2,
  },
  stageTimestampPending: {
    fontSize: 12,
    color: "#94a3b8",
    marginTop: 2,
  },
  dispatchSubCard: {
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  dispatchSubCardText: {
    fontSize: 12,
    color: "#334155",
  },

  /* Escalation Hierarchy */
  escalationList: {
    gap: 4,
    marginTop: 8,
  },
  levelCard: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: "center",
    position: "relative",
  },
  levelCardActive: {
    backgroundColor: "#f0f7ff",
    borderColor: "#bfdbfe",
    borderWidth: 1.5,
  },
  levelTag: {
    position: "absolute",
    top: -12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  levelTagActive: {
    backgroundColor: "#dbeafe",
    borderColor: "#93c5fd",
  },
  levelTagText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#475569",
  },
  levelTagTextActive: {
    fontSize: 11,
    fontWeight: "700",
    color: "#0040a1",
  },
  levelIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    marginTop: 4,
  },
  levelIconCircleActive: {
    backgroundColor: "#0040a1",
  },
  levelRoleTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 2,
  },
  levelRoleSubtitle: {
    fontSize: 12,
    color: "#64748b",
  },
  arrowWrap: {
    alignItems: "center",
    marginVertical: 4,
  },
  deleteSection: {
    marginTop: 20,
    gap: 6,
  },
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#dc2626",
    backgroundColor: "#fef2f2",
  },
  deleteBtnDisabled: {
    borderColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#dc2626",
  },
  deleteBtnTextDisabled: {
    color: "#94a3b8",
  },
  deleteDisabledNote: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
  },
});
