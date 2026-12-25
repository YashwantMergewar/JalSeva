import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertTriangle, CheckCircle2, Clock3, ClipboardList } from "lucide-react-native";
import { adminAnalyticsService, type AnalyticsPreset } from "../../src/services/adminAnalytics.service";
import { subscribeToComplaintEvents } from "../../src/lib/socket";

const presets: AnalyticsPreset[] = ["today", "7d", "30d", "month"];

export default function ComplaintsScreen() {
  const [preset, setPreset] = useState<AnalyticsPreset>("today");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true); else setLoading(true);
    try { setData(await adminAnalyticsService.complaints({ preset })); }
    finally { setLoading(false); setRefreshing(false); }
  }, [preset]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const unsubscribe = subscribeToComplaintEvents(() => void load(true));
    return unsubscribe;
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <View style={styles.header}><Text style={styles.headerTitle}>Complaint Analytics</Text></View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />} contentContainerStyle={styles.content}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {presets.map((item) => (
            <Pressable key={item} style={[styles.filter, preset === item && styles.filterActive]} onPress={() => setPreset(item)}>
              <Text style={[styles.filterText, preset === item && styles.filterTextActive]}>{item === "today" ? "Today" : item === "7d" ? "7 days" : item === "30d" ? "30 days" : "This month"}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {loading && !data ? <ActivityIndicator color="#0649aa" /> : (
          <>
            <View style={styles.grid}>
              <Metric icon={<ClipboardList size={20} color="#0649aa" />} label="Received" value={data?.summary?.totalComplaints} />
              <Metric icon={<Clock3 size={20} color="#d97706" />} label="Pending" value={data?.summary?.pendingComplaints} />
              <Metric icon={<AlertTriangle size={20} color="#7c3aed" />} label="In progress" value={data?.summary?.inProgressComplaints} />
              <Metric icon={<CheckCircle2 size={20} color="#059669" />} label="Resolved" value={data?.summary?.resolvedComplaints} />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Resolution Performance</Text>
              <Text style={styles.performance}>{data?.summary?.averageResolutionHours == null ? "No resolution time available" : `${data.summary.averageResolutionHours} hours average`}</Text>
              <Text style={styles.performanceMeta}>Resolved within period: {data?.summary?.resolvedWithinPeriod ?? 0} · Unresolved: {data?.summary?.unresolvedComplaints ?? 0}</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Complaint Status Distribution</Text>
              {(data?.statusDistribution ?? []).map((item: any) => (
                <View key={item.status} style={styles.row}><Text style={styles.rowLabel}>{item.status.replaceAll("_", " ")}</Text><Text style={styles.rowValue}>{item.count}</Text></View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Ward-wise Complaints</Text>
              {(data?.wardAnalytics ?? []).map((item: any) => (
                <View key={item.wardId} style={styles.wardRow}>
                  <Text style={styles.wardTitle}>Ward {item.wardNumber} · {item.wardName}</Text>
                  <Text style={styles.wardMetric}>{item.total} total · {item.pending} pending · {item.inProgress} in progress · {item.resolved} resolved</Text>
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | undefined }) {
  return <View style={styles.metric}><View style={styles.metricIcon}>{icon}</View><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value?.toLocaleString() ?? "—"}</Text></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: { paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
  headerTitle: { color: "#0f172a", fontSize: 18, fontWeight: "800" },
  content: { padding: 16, gap: 12 },
  filters: { gap: 8, paddingBottom: 4 },
  filter: { borderRadius: 18, borderWidth: 1, borderColor: "#dbe3ef", backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 8 },
  filterActive: { backgroundColor: "#0649aa", borderColor: "#0649aa" },
  filterText: { color: "#475569", fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: "#fff" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { width: "48%", backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 12, padding: 12 },
  metricIcon: { width: 34, height: 34, borderRadius: 8, backgroundColor: "#eff6ff", alignItems: "center", justifyContent: "center", marginBottom: 8 },
  metricLabel: { color: "#64748b", fontSize: 11 },
  metricValue: { color: "#0f172a", fontSize: 23, fontWeight: "800" },
  card: { backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 12, padding: 14 },
  cardTitle: { color: "#0f172a", fontSize: 15, fontWeight: "800", marginBottom: 8 },
  performance: { color: "#0649aa", fontSize: 18, fontWeight: "800" },
  performanceMeta: { color: "#64748b", fontSize: 12, marginTop: 5 },
  row: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: "#f1f5f9", paddingVertical: 9 },
  rowLabel: { color: "#475569", fontSize: 12, textTransform: "capitalize" },
  rowValue: { color: "#0f172a", fontWeight: "800" },
  wardRow: { borderTopWidth: 1, borderTopColor: "#f1f5f9", paddingVertical: 10 },
  wardTitle: { color: "#0f172a", fontWeight: "800" },
  wardMetric: { color: "#64748b", fontSize: 12, marginTop: 4 },
});
