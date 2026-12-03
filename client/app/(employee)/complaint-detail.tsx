import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Pressable,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowLeft,
  User,
  FileText,
  MapPin,
  Clock,
  ChevronRight,
  CheckCircle2,
  XCircle,
  UserCheck,
  Phone,
  ClipboardList,
} from "lucide-react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useAuth } from "../../src/context/AuthContext";
import {
  complaintService,
  type ComplaintItem,
  type ComplaintStatus,
  type DepartmentStaffMember,
} from "../../src/services/complaint.service";
import { getApiErrorMessage } from "../../src/api/client";
import { subscribeToComplaintEvents } from "../../src/lib/socket";

function StatusBadge({ status }: { status: ComplaintStatus }) {
  const config: Record<ComplaintStatus, { bg: string; text: string }> = {
    PENDING: { bg: "#fef9c3", text: "#854d0e" },
    ASSIGNED: { bg: "#dbeafe", text: "#1d4ed8" },
    IN_PROGRESS: { bg: "#8df1e0", text: "#006b5f" },
    RESOLVED: { bg: "#dcfce7", text: "#166534" },
    REJECTED: { bg: "#fee2e2", text: "#991b1b" },
    CLOSED: { bg: "#f1f5f9", text: "#475569" },
  };
  const c = config[status] ?? { bg: "#f1f5f9", text: "#475569" };
  return (
    <View style={[sb.wrap, { backgroundColor: c.bg }]}>
      <Text style={[sb.text, { color: c.text }]}>{status.replace(/_/g, " ")}</Text>
    </View>
  );
}

const sb = StyleSheet.create({
  wrap: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  text: { fontSize: 12, fontWeight: "700" },
});

interface ActionModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  inputLabel: string;
  inputPlaceholder: string;
  submitLabel: string;
  onSubmit: (value: string) => void;
  minLength?: number;
}

function ActionModal({
  visible,
  onClose,
  title,
  inputLabel,
  inputPlaceholder,
  submitLabel,
  onSubmit,
  minLength = 10,
}: ActionModalProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (trimmed.length < minLength) {
      setError(`Please enter at least ${minLength} characters.`);
      return;
    }
    onSubmit(trimmed);
    setValue("");
    setError("");
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={modal.overlay}>
        <View style={modal.sheet}>
          <Text style={modal.title}>{title}</Text>
          <Text style={modal.label}>{inputLabel}</Text>
          <TextInput
            style={[modal.input, modal.inputMulti]}
            placeholder={inputPlaceholder}
            placeholderTextColor="#94a3b8"
            value={value}
            onChangeText={(t) => {
              setValue(t);
              setError("");
            }}
            multiline
            textAlignVertical="top"
          />
          {error ? <Text style={modal.error}>{error}</Text> : null}
          <View style={modal.actions}>
            <Pressable style={modal.cancelBtn} onPress={onClose}>
              <Text style={modal.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={modal.submitBtn} onPress={handleSubmit}>
              <Text style={modal.submitText}>{submitLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function AssignModal({
  visible,
  onClose,
  staff,
  loadingStaff,
  onAssign,
}: {
  visible: boolean;
  onClose: () => void;
  staff: DepartmentStaffMember[];
  loadingStaff: boolean;
  onAssign: (employee: DepartmentStaffMember, assignmentType: "INSPECTION" | "REPAIR", remarks?: string) => void;
}) {
  const [assignmentType, setAssignmentType] = useState<"INSPECTION" | "REPAIR">("INSPECTION");
  const [remarks, setRemarks] = useState("");

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={modal.overlay}>
        <View style={[modal.sheet, { maxHeight: "82%" }]}>
          <Text style={modal.title}>Assign Department Staff</Text>

          <Text style={modal.label}>Assignment Type</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {(["INSPECTION", "REPAIR"] as const).map((type) => (
              <Pressable
                key={type}
                onPress={() => setAssignmentType(type)}
                style={[
                  modal.typeChip,
                  assignmentType === type && modal.typeChipActive,
                ]}
              >
                <Text
                  style={[
                    modal.typeChipText,
                    assignmentType === type && modal.typeChipTextActive,
                  ]}
                >
                  {type}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={modal.label}>Remarks (Optional)</Text>
          <TextInput
            style={modal.input}
            placeholder="Instructions for assigned employee..."
            placeholderTextColor="#94a3b8"
            value={remarks}
            onChangeText={setRemarks}
          />

          <Text style={modal.label}>Select Staff Member</Text>
          {loadingStaff ? (
            <ActivityIndicator size="small" color="#0040a1" style={{ marginVertical: 16 }} />
          ) : staff.length === 0 ? (
            <Text style={{ color: "#64748b", paddingVertical: 12 }}>
              No active employees found in your department.
            </Text>
          ) : (
            <ScrollView style={{ maxHeight: 260 }}>
              {staff.map((s) => (
                <Pressable
                  key={s.id}
                  style={modal.staffRow}
                  onPress={() => {
                    onAssign(s, assignmentType, remarks.trim() || undefined);
                    setRemarks("");
                    onClose();
                  }}
                >
                  <View style={modal.staffAvatar}>
                    <Text style={modal.staffInitial}>{s.fullname[0]?.toUpperCase() || "E"}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={modal.staffName}>{s.fullname}</Text>
                    <Text style={modal.staffRole}>
                      {s.roleName.replace(/_/g, " ")} {s.employeeId ? `· ${s.employeeId}` : ""}
                    </Text>
                  </View>
                  <ChevronRight size={14} color="#94a3b8" strokeWidth={2} />
                </Pressable>
              ))}
            </ScrollView>
          )}

          <Pressable style={modal.cancelBtn} onPress={onClose}>
            <Text style={modal.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const modal = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  title: { fontSize: 17, fontWeight: "700", color: "#111827" },
  label: { fontSize: 13, fontWeight: "600", color: "#374151" },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: "#111827",
  },
  inputMulti: { minHeight: 100 },
  error: { fontSize: 12, color: "#dc2626" },
  actions: { flexDirection: "row", gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelText: { fontSize: 14, fontWeight: "600", color: "#374151" },
  submitBtn: {
    flex: 1,
    backgroundColor: "#0040a1",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  submitText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  typeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    alignItems: "center",
  },
  typeChipActive: {
    backgroundColor: "#eff6ff",
    borderColor: "#0040a1",
  },
  typeChipText: { fontSize: 12, fontWeight: "600", color: "#64748b" },
  typeChipTextActive: { color: "#0040a1" },
  staffRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  staffAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  staffInitial: { fontSize: 15, fontWeight: "700", color: "#fff" },
  staffName: { fontSize: 14, fontWeight: "600", color: "#111827" },
  staffRole: { fontSize: 12, color: "#64748b" },
});

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={sec.card}>
      <View style={sec.header}>
        {icon}
        <Text style={sec.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const sec = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  title: { fontSize: 14, fontWeight: "700", color: "#111827" },
});

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={ir.row}>
      <Text style={ir.label}>{label}</Text>
      <Text style={ir.value}>{value}</Text>
    </View>
  );
}

const ir = StyleSheet.create({
  row: { marginBottom: 10 },
  label: { fontSize: 12, color: "#94a3b8", marginBottom: 2 },
  value: { fontSize: 14, fontWeight: "500", color: "#111827" },
});

export default function ComplaintDetailScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();

  const roleName = user?.role?.name?.trim().toUpperCase() || "";
  const isClerk = roleName === "JUNIOR_CLERK" || roleName === "SENIOR_CLERK";
  const isEngineer = roleName === "ENGINEER";
  const isAdmin = roleName === "ADMIN";
  const canManageAssignments = isClerk || isAdmin;
  const canResolveOrReject = isClerk || isEngineer || isAdmin;

  const [complaint, setComplaint] = useState<ComplaintItem | null>(null);
  const [staff, setStaff] = useState<DepartmentStaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingStaff, setLoadingStaff] = useState(false);

  const [showAssign, setShowAssign] = useState(false);
  const [showResolve, setShowResolve] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadComplaint = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      let data: ComplaintItem | null = null;
      if (isClerk || isAdmin) {
        data = await complaintService.getClerkComplaintDetail(id);
      } else if (isEngineer) {
        data = await complaintService.getEngineerComplaintDetail(id);
      } else {
        const assigned = await complaintService.getAssignedComplaints({ limit: 50 });
        const match = assigned.assignments.find((a) => a.complaint?.id === id);
        if (match?.complaint) {
          const events = await complaintService.getComplaintTimeline(id);
          data = { ...match.complaint, events };
        }
      }
      setComplaint(data);
    } catch (error) {
      console.warn("[ComplaintDetailScreen] Failed to load complaint:", error);
      setComplaint(null);
    } finally {
      setLoading(false);
    }
  }, [id, isClerk, isEngineer, isAdmin]);

  useEffect(() => {
    loadComplaint();
  }, [loadComplaint]);

  useEffect(() => {
    if (!id) return;
    const unsubscribe = subscribeToComplaintEvents((_event, payload) => {
      if (payload?.complaintId === id) {
        loadComplaint();
      }
    });
    return unsubscribe;
  }, [id, loadComplaint]);

  const openAssignModal = async () => {
    setShowAssign(true);
    if (staff.length === 0) {
      setLoadingStaff(true);
      try {
        const list = await complaintService.getDepartmentStaff();
        setStaff(list);
      } catch (err) {
        Alert.alert("Error", getApiErrorMessage(err, "Unable to load department staff."));
      } finally {
        setLoadingStaff(false);
      }
    }
  };

  const handleAssign = async (
    employee: DepartmentStaffMember,
    assignmentType: "INSPECTION" | "REPAIR",
    remarks?: string
  ) => {
    if (!complaint) return;
    setActionLoading(true);
    try {
      await complaintService.assignComplaint(complaint.id, {
        assignedTo: employee.id,
        assignmentType,
        remarks,
      });
      await loadComplaint();
      Alert.alert("Assigned", `Assigned ${employee.fullname} for ${assignmentType.toLowerCase()}.`);
    } catch (err) {
      Alert.alert("Assignment Failed", getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleResolve = async (resolutionDescription: string) => {
    if (!complaint) return;
    setActionLoading(true);
    try {
      await complaintService.resolveComplaint(complaint.id, resolutionDescription);
      await loadComplaint();
      Alert.alert("Resolved", "Complaint has been marked as resolved.");
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (rejectionReason: string) => {
    if (!complaint) return;
    setActionLoading(true);
    try {
      await complaintService.rejectComplaint(complaint.id, rejectionReason);
      await loadComplaint();
      Alert.alert("Rejected", "Complaint has been rejected.");
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleInstructions = async (content: string) => {
    if (!complaint) return;
    setActionLoading(true);
    try {
      await complaintService.submitEngineerInstructions(complaint.id, content);
      await loadComplaint();
      Alert.alert("Submitted", "Technical instructions added to complaint.");
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateMyAssignment = async (nextStatus: "ACCEPTED" | "IN_PROGRESS" | "COMPLETED") => {
    if (!complaint) return;
    setActionLoading(true);
    try {
      await complaintService.updateAssignmentStatus(complaint.id, nextStatus);
      await loadComplaint();
      Alert.alert("Updated", `Task marked as ${nextStatus.replace(/_/g, " ").toLowerCase()}.`);
    } catch (err) {
      Alert.alert("Error", getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={22} color="#0040a1" strokeWidth={2} />
          </Pressable>
        </View>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color="#0040a1" />
        </View>
      </SafeAreaView>
    );
  }

  if (!complaint) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={22} color="#0040a1" strokeWidth={2} />
          </Pressable>
          <Text style={styles.headerTitle}>Complaint Detail</Text>
        </View>
        <View style={styles.loadingCenter}>
          <Text style={styles.errorText}>Complaint not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isTerminal =
    complaint.status === "RESOLVED" ||
    complaint.status === "REJECTED" ||
    complaint.status === "CLOSED";

  const activeAssignments = (complaint.assignments || []).filter((a) => !a.unassignedAt);
  const myAssignment = activeAssignments.find((a) => a.assignee?.id === user?.id);
  const events = complaint.events || [];
  const reportedDate = new Date(complaint.createdAt).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <ArrowLeft size={22} color="#0040a1" strokeWidth={2} />
          </Pressable>
          <Text style={styles.headerTitle}>#{complaint.referenceNumber}</Text>
        </View>
        <StatusBadge status={complaint.status} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title Card */}
        <View style={styles.titleCard}>
          <Text style={styles.complaintType}>{complaint.category?.name || "Water Issue"}</Text>
          <Text style={styles.complaintMeta}>
            #{complaint.referenceNumber} · Priority: {complaint.priority} · Logged on {reportedDate}
          </Text>
        </View>

        {/* Complainant Details */}
        <SectionCard
          icon={<User size={16} color="#0040a1" strokeWidth={2} />}
          title="Complainant Details"
        >
          <InfoRow label="Citizen Name" value={complaint.citizen?.fullname || "Citizen"} />
          {complaint.citizen?.mobile_no && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
              <Phone size={14} color="#0040a1" />
              <Text style={ir.value}>{complaint.citizen.mobile_no}</Text>
            </View>
          )}
          <InfoRow label="Department" value={complaint.department?.name || "Water"} />
          <InfoRow label="Category" value={complaint.category?.name || "Water Issue"} />
        </SectionCard>

        {/* Description & Evidence */}
        <SectionCard
          icon={<FileText size={16} color="#0040a1" strokeWidth={2} />}
          title="Complaint Description & Evidence"
        >
          <Text style={styles.description}>{complaint.description}</Text>
          <View style={styles.evidenceSection}>
            <Text style={styles.evidenceLabel}>Attached Evidence</Text>
            {complaint.attachments && complaint.attachments.length > 0 ? (
              <View style={styles.evidenceRow}>
                {complaint.attachments.map((att) =>
                  att.fileType === "IMAGE" ? (
                    <Image
                      key={att.id}
                      source={{ uri: att.fileUrl }}
                      style={styles.evidenceImage}
                    />
                  ) : (
                    <View key={att.id} style={styles.evidencePlaceholder}>
                      <Text style={styles.evidencePlaceholderText}>{att.fileType}</Text>
                    </View>
                  )
                )}
              </View>
            ) : (
              <Text style={styles.noEvidence}>No files attached by citizen.</Text>
            )}
          </View>
        </SectionCard>

        {/* Location */}
        <SectionCard
          icon={<MapPin size={16} color="#0040a1" strokeWidth={2} />}
          title="Location Snapshot"
        >
          <InfoRow label="Area / Locality" value={complaint.locationArea} />
          <InfoRow label="Pincode" value={complaint.locationPincode} />
          {complaint.locationLandmark && (
            <InfoRow label="Landmark" value={complaint.locationLandmark} />
          )}
          {complaint.ward && (
            <InfoRow
              label="Ward"
              value={`Ward ${complaint.ward.wardNumber} - ${complaint.ward.name}`}
            />
          )}
        </SectionCard>

        {/* Active Assignments */}
        {activeAssignments.length > 0 && (
          <SectionCard
            icon={<UserCheck size={16} color="#0040a1" strokeWidth={2} />}
            title="Active Assignments"
          >
            {activeAssignments.map((a) => (
              <View key={a.id} style={styles.assignedRow}>
                <View style={styles.assignedAvatar}>
                  <Text style={styles.assignedInitial}>
                    {a.assignee?.fullname?.[0]?.toUpperCase() || "S"}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.assignedName}>{a.assignee?.fullname || "Employee"}</Text>
                  <Text style={styles.assignedRole}>
                    {a.assignmentType} · {a.status} ·{" "}
                    {a.assignee?.role?.name?.replace(/_/g, " ") || "Staff"}
                  </Text>
                  {a.remarks ? (
                    <Text style={styles.assignedRemarks}>Note: {a.remarks}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </SectionCard>
        )}

        {/* Reports */}
        {complaint.reports && complaint.reports.length > 0 && (
          <SectionCard
            icon={<ClipboardList size={16} color="#0040a1" strokeWidth={2} />}
            title="Reports & Instructions"
          >
            {complaint.reports.map((r) => (
              <View key={r.id} style={{ marginBottom: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: "700", color: "#0040a1" }}>
                  {r.reportType.replace(/_/g, " ")}
                </Text>
                <Text style={{ fontSize: 13, color: "#334155", marginTop: 2 }}>{r.content}</Text>
                <Text style={{ fontSize: 11, color: "#94a3b8", marginTop: 2 }}>
                  By {r.author?.fullname || "Staff"} ·{" "}
                  {new Date(r.createdAt).toLocaleString("en-IN")}
                </Text>
              </View>
            ))}
          </SectionCard>
        )}

        {/* Dynamic Tracking History */}
        <SectionCard
          icon={<Clock size={16} color="#0040a1" strokeWidth={2} />}
          title="Tracking Timeline"
        >
          {events.length === 0 ? (
            <Text style={styles.noEvidence}>No timeline events recorded yet.</Text>
          ) : (
            events.map((ev, i) => (
              <View key={ev.id} style={hi.row}>
                <View style={hi.timeline}>
                  <View style={[hi.dot, hi.dotDone]} />
                  {i < events.length - 1 && <View style={[hi.line, hi.lineDone]} />}
                </View>
                <View style={hi.content}>
                  <Text style={hi.stage}>{ev.eventType.replace(/_/g, " ")}</Text>
                  <Text style={hi.timestamp}>
                    {new Date(ev.createdAt).toLocaleString("en-IN")}
                  </Text>
                  <Text style={hi.note}>{ev.description}</Text>
                  {ev.performer?.fullname && (
                    <Text style={hi.by}>By: {ev.performer.fullname}</Text>
                  )}
                </View>
              </View>
            ))
          )}
        </SectionCard>

        {/* Action Buttons */}
        {!isTerminal && (
          <View style={styles.actionsSection}>
            {actionLoading && (
              <ActivityIndicator size="small" color="#0040a1" style={{ marginBottom: 8 }} />
            )}

            {myAssignment && myAssignment.status === "ASSIGNED" && (
              <Pressable
                style={[styles.assignBtn, { backgroundColor: "#006b5f" }]}
                onPress={() => handleUpdateMyAssignment("ACCEPTED")}
                disabled={actionLoading}
              >
                <CheckCircle2 size={16} color="#fff" strokeWidth={2} />
                <Text style={styles.assignBtnText}>Accept Assigned Task</Text>
              </Pressable>
            )}

            {myAssignment && myAssignment.status === "ACCEPTED" && (
              <Pressable
                style={[styles.assignBtn, { backgroundColor: "#0040a1" }]}
                onPress={() => handleUpdateMyAssignment("IN_PROGRESS")}
                disabled={actionLoading}
              >
                <Clock size={16} color="#fff" strokeWidth={2} />
                <Text style={styles.assignBtnText}>Start Work</Text>
              </Pressable>
            )}

            {myAssignment && myAssignment.status === "IN_PROGRESS" && (
              <Pressable
                style={[styles.assignBtn, { backgroundColor: "#16a34a" }]}
                onPress={() => handleUpdateMyAssignment("COMPLETED")}
                disabled={actionLoading}
              >
                <CheckCircle2 size={16} color="#fff" strokeWidth={2} />
                <Text style={styles.assignBtnText}>Mark Task Completed</Text>
              </Pressable>
            )}

            {canManageAssignments && (
              <Pressable
                style={styles.assignBtn}
                onPress={openAssignModal}
                disabled={actionLoading}
              >
                <UserCheck size={16} color="#fff" strokeWidth={2} />
                <Text style={styles.assignBtnText}>Assign Inspection / Repair Staff</Text>
              </Pressable>
            )}

            {(isEngineer || isAdmin) && (
              <Pressable
                style={styles.actionOutline}
                onPress={() => setShowInstructions(true)}
                disabled={actionLoading}
              >
                <FileText size={15} color="#0040a1" strokeWidth={2} />
                <Text style={styles.actionOutlineText}>Add Technical Instructions</Text>
              </Pressable>
            )}

            {canResolveOrReject && (
              <View style={styles.actionsRow}>
                <Pressable
                  style={[styles.actionOutline, { borderColor: "#dc2626", backgroundColor: "#fef2f2" }]}
                  onPress={() => setShowReject(true)}
                  disabled={actionLoading}
                >
                  <XCircle size={15} color="#dc2626" strokeWidth={2} />
                  <Text style={[styles.actionOutlineText, { color: "#dc2626" }]}>Reject</Text>
                </Pressable>
                <Pressable
                  style={[styles.actionOutline, { borderColor: "#16a34a", backgroundColor: "#f0fdf4" }]}
                  onPress={() => setShowResolve(true)}
                  disabled={actionLoading}
                >
                  <CheckCircle2 size={15} color="#16a34a" strokeWidth={2} />
                  <Text style={[styles.actionOutlineText, { color: "#16a34a" }]}>Resolve</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {isTerminal && (
          <View style={styles.resolvedBanner}>
            <CheckCircle2 size={18} color="#16a34a" strokeWidth={2} />
            <Text style={styles.resolvedBannerText}>
              This complaint is {complaint.status.toLowerCase()}.
              {complaint.resolutionDescription ? ` (${complaint.resolutionDescription})` : ""}
              {complaint.rejectionReason ? ` (Reason: ${complaint.rejectionReason})` : ""}
            </Text>
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      <AssignModal
        visible={showAssign}
        onClose={() => setShowAssign(false)}
        staff={staff}
        loadingStaff={loadingStaff}
        onAssign={handleAssign}
      />

      <ActionModal
        visible={showResolve}
        onClose={() => setShowResolve(false)}
        title="Resolve Complaint"
        inputLabel="Resolution Description *"
        inputPlaceholder="Describe the repair/resolution work completed (min 10 chars)..."
        submitLabel="Mark Resolved"
        onSubmit={handleResolve}
      />

      <ActionModal
        visible={showReject}
        onClose={() => setShowReject(false)}
        title="Reject Complaint"
        inputLabel="Rejection Reason *"
        inputPlaceholder="Provide a clear reason for rejecting this complaint (min 10 chars)..."
        submitLabel="Reject"
        onSubmit={handleReject}
      />

      <ActionModal
        visible={showInstructions}
        onClose={() => setShowInstructions(false)}
        title="Engineer Technical Instructions"
        inputLabel="Instructions *"
        inputPlaceholder="Enter technical directions for the field repair team..."
        submitLabel="Submit Instructions"
        onSubmit={handleInstructions}
      />
    </SafeAreaView>
  );
}

const hi = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, marginBottom: 4 },
  timeline: { alignItems: "center", width: 16 },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 2 },
  dotDone: { backgroundColor: "#0040a1" },
  line: { width: 2, flex: 1, minHeight: 30, marginTop: 2 },
  lineDone: { backgroundColor: "#0040a1" },
  content: { flex: 1, paddingBottom: 14 },
  stage: { fontSize: 13, fontWeight: "700", color: "#111827" },
  timestamp: { fontSize: 11, color: "#94a3b8", marginVertical: 2 },
  note: { fontSize: 13, color: "#374151", lineHeight: 18 },
  by: { fontSize: 11, color: "#64748b", marginTop: 2 },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },

  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  backBtn: { padding: 6 },
  headerTitle: { fontSize: 16, fontWeight: "700", color: "#0040a1" },

  loadingCenter: { flex: 1, justifyContent: "center", alignItems: "center" },
  errorText: { fontSize: 15, color: "#94a3b8" },

  scroll: { flex: 1 },
  scrollContent: { padding: 14 },

  titleCard: {
    backgroundColor: "#ffffff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 12,
    gap: 4,
  },
  complaintType: { fontSize: 20, fontWeight: "700", color: "#111827" },
  complaintMeta: { fontSize: 12, color: "#64748b" },

  description: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 21,
    marginBottom: 12,
  },
  evidenceSection: { gap: 6 },
  evidenceLabel: { fontSize: 12, fontWeight: "600", color: "#64748b" },
  evidenceRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  evidenceImage: {
    width: 88,
    height: 88,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  evidencePlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  evidencePlaceholderText: { fontSize: 11, color: "#64748b", fontWeight: "600" },
  noEvidence: { fontSize: 13, color: "#94a3b8" },

  assignedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  assignedAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  assignedInitial: { fontSize: 16, fontWeight: "700", color: "#fff" },
  assignedName: { fontSize: 14, fontWeight: "700", color: "#111827" },
  assignedRole: { fontSize: 12, color: "#64748b" },
  assignedRemarks: { fontSize: 12, color: "#334155", marginTop: 2 },

  actionsSection: { gap: 10, marginTop: 4 },
  actionsRow: { flexDirection: "row", gap: 10 },
  assignBtn: {
    backgroundColor: "#0040a1",
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  assignBtnText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  actionOutline: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: "#0040a1",
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#fff",
  },
  actionOutlineText: { fontSize: 13, fontWeight: "600", color: "#0040a1" },

  resolvedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  resolvedBannerText: { fontSize: 13, fontWeight: "600", color: "#166534", flex: 1 },
});
