import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock3,
  Droplets,
  FileText,
  Settings,
  Users,
} from "lucide-react-native";
import { useAuth } from "../../src/context/AuthContext";
import { getApiErrorMessage } from "../../src/api/client";
import {
  adminAnalyticsService,
  type AnalyticsPreset,
} from "../../src/services/adminAnalytics.service";
import { subscribeToComplaintEvents, subscribeToWaterEvents } from "../../src/lib/socket";

const presetLabels: Array<{ value: AnalyticsPreset; label: string }> = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "month", label: "This month" },
];

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const [preset, setPreset] = useState<AnalyticsPreset>("today");
  const [overview, setOverview] = useState<any>(null);
  const [attention, setAttention] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const [nextOverview, nextAttention] = await Promise.all([
        adminAnalyticsService.overview({ preset }),
        adminAnalyticsService.attention(),
      ]);
      setOverview(nextOverview);
      setAttention(nextAttention);
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to load analytics."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [preset]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const unsubscribeWater = subscribeToWaterEvents(() => void load(true));
    const unsubscribeComplaints = subscribeToComplaintEvents(() => void load(true));
    return () => {
      unsubscribeWater();
      unsubscribeComplaints();
    };
  }, [load]);

  const initial = user?.fullname?.charAt(0).toUpperCase() ?? "A";

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.logo}><Droplets size={18} color="#065f46" /></View>
          <View>
            <Text style={styles.brand}>Jal Seva <Text style={styles.adminBadge}>ADMIN</Text></Text>
            <Text style={styles.sub}>Municipal Water Board</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Bell size={20} color="#475569" />
          <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
        </View>
      </View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.title}>Chief Officer Dashboard</Text>
        <Text style={styles.period}>{overview?.reportingPeriod?.label ?? "Loading reporting period..."}</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {presetLabels.map((item) => (
            <Pressable
              key={item.value}
              style={[styles.filter, preset === item.value && styles.filterActive]}
              onPress={() => setPreset(item.value)}
            >
              <Text style={[styles.filterText, preset === item.value && styles.filterTextActive]}>{item.label}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {loading && !overview ? (
          <View style={styles.center}><ActivityIndicator color="#0649aa" /><Text style={styles.loadingText}>Loading live analytics...</Text></View>
        ) : error ? (
          <View style={styles.errorCard}><AlertTriangle size={20} color="#dc2626" /><Text style={styles.errorText}>{error}</Text></View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Water Operations</Text>
            <View style={styles.grid}>
              <Kpi label="Total schedules" value={overview?.water?.totalSchedules} icon={<Droplets size={20} color="#0649aa" />} />
              <Kpi label="Completed dispatches" value={overview?.water?.completedDispatches} icon={<CheckCircle2 size={20} color="#059669" />} />
              <Kpi label="Pending dispatches" value={overview?.water?.pendingDispatches} icon={<Clock3 size={20} color="#d97706" />} />
              <Kpi label="Delayed dispatches" value={overview?.water?.delayedDispatches} icon={<AlertTriangle size={20} color="#dc2626" />} />
            </View>

            <Text style={styles.sectionTitle}>Complaint Management</Text>
            <View style={styles.grid}>
              <Kpi label="Total complaints" value={overview?.complaints?.totalComplaints} icon={<FileText size={20} color="#0649aa" />} />
              <Kpi label="Pending" value={overview?.complaints?.pendingComplaints} icon={<Clock3 size={20} color="#d97706" />} />
              <Kpi label="In progress" value={overview?.complaints?.inProgressComplaints} icon={<Users size={20} color="#7c3aed" />} />
              <Kpi label="Resolved" value={overview?.complaints?.resolvedComplaints} icon={<CheckCircle2 size={20} color="#059669" />} />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Dispatch Status Distribution</Text>
              {(overview?.water?.dispatchStatusDistribution ?? []).map((item: any) => (
                <StatusRow key={item.status} label={item.status} count={item.count} />
              ))}
            </View>

            <Text style={styles.sectionTitle}>Needs Attention</Text>
            {(attention?.pendingComplaints?.length ?? 0) === 0 &&
            (attention?.delayedDispatches?.length ?? 0) === 0 ? (
              <View style={styles.emptyCard}><CheckCircle2 size={22} color="#059669" /><Text style={styles.emptyText}>No current operational exceptions</Text></View>
            ) : (
              <>
                {attention.pendingComplaints.slice(0, 5).map((item: any) => (
                  <AttentionCard
                    key={item.id}
                    title={item.referenceNumber}
                    meta={`${item.status} · unresolved ${item.unresolvedDays} day${item.unresolvedDays === 1 ? "" : "s"}`}
                    description={item.description}
                  />
                ))}
                {attention.delayedDispatches.slice(0, 5).map((item: any) => (
                  <AttentionCard
                    key={item.id}
                    title={`Ward ${item.schedule?.ward?.wardNumber ?? "-"} dispatch`}
                    meta={`${item.dispatchStatus} · scheduled ${new Date(item.schedule?.scheduledDate).toLocaleDateString()}`}
                    description="Dispatch remains incomplete beyond its scheduled end time."
                  />
                ))}
              </>
            )}
          </>
        )}
        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Kpi({ label, value, icon }: { label: string; value: number | undefined; icon: React.ReactNode }) {
  return (
    <View style={styles.kpi}>
      <View style={styles.kpiIcon}>{icon}</View>
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={styles.kpiValue}>{value === undefined ? "—" : value.toLocaleString()}</Text>
    </View>
  );
}

function StatusRow({ label, count }: { label: string; count: number }) {
  return (
    <View style={styles.statusRow}>
      <Text style={styles.statusLabel}>{label.replaceAll("_", " ")}</Text>
      <Text style={styles.statusCount}>{count}</Text>
    </View>
  );
}

function AttentionCard({ title, meta, description }: { title: string; meta: string; description: string }) {
  return (
    <View style={styles.attentionCard}>
      <Text style={styles.attentionTitle}>{title}</Text>
      <Text style={styles.attentionMeta}>{meta}</Text>
      <Text style={styles.attentionDesc} numberOfLines={2}>{description}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: { height: 64, paddingHorizontal: 16, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e5e7eb", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 9 },
  logo: { width: 36, height: 36, borderRadius: 10, backgroundColor: "#d1fae5", alignItems: "center", justifyContent: "center" },
  brand: { color: "#111827", fontSize: 15, fontWeight: "800" },
  adminBadge: { color: "#065f46", fontSize: 9, backgroundColor: "#d1fae5" },
  sub: { color: "#64748b", fontSize: 11, marginTop: 2 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#065f46", alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "800" },
  content: { padding: 16 },
  title: { color: "#0f172a", fontSize: 20, fontWeight: "800" },
  period: { color: "#64748b", fontSize: 12, marginTop: 3, marginBottom: 12 },
  filters: { gap: 8, paddingBottom: 14 },
  filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: "#dbe3ef", backgroundColor: "#fff" },
  filterActive: { backgroundColor: "#0649aa", borderColor: "#0649aa" },
  filterText: { color: "#475569", fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: "#fff" },
  center: { alignItems: "center", paddingVertical: 40 },
  loadingText: { color: "#64748b", marginTop: 8 },
  errorCard: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fef2f2", borderWidth: 1, borderColor: "#fecaca", borderRadius: 10, padding: 14 },
  errorText: { color: "#991b1b", flex: 1 },
  sectionTitle: { color: "#0f172a", fontSize: 16, fontWeight: "800", marginTop: 8, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  kpi: { width: "48%", minHeight: 112, borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", backgroundColor: "#fff", padding: 12 },
  kpiIcon: { width: 34, height: 34, borderRadius: 8, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  kpiLabel: { color: "#64748b", fontSize: 11 },
  kpiValue: { color: "#0f172a", fontSize: 24, fontWeight: "800", marginTop: 2 },
  card: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", padding: 14, marginTop: 8, marginBottom: 6 },
  cardTitle: { color: "#0f172a", fontSize: 14, fontWeight: "800", marginBottom: 8 },
  statusRow: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#f1f5f9", paddingVertical: 9 },
  statusLabel: { color: "#475569", fontSize: 12, textTransform: "capitalize" },
  statusCount: { color: "#0f172a", fontWeight: "800" },
  emptyCard: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, backgroundColor: "#ecfdf5", borderWidth: 1, borderColor: "#a7f3d0", padding: 14 },
  emptyText: { color: "#065f46", fontWeight: "700" },
  attentionCard: { backgroundColor: "#fff", borderRadius: 12, borderWidth: 1, borderColor: "#e2e8f0", padding: 12, marginBottom: 8 },
  attentionTitle: { color: "#0f172a", fontSize: 13, fontWeight: "800" },
  attentionMeta: { color: "#b45309", fontSize: 11, marginTop: 3 },
  attentionDesc: { color: "#64748b", fontSize: 12, marginTop: 5, lineHeight: 17 },
});
