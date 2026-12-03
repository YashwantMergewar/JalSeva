import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  Megaphone,
  Wrench,
  Droplets,
  Waves,
  Gauge,
  FlaskConical,
  ChevronRight,
  AlertTriangle,
} from "lucide-react-native";
import CitizenHeader from "../components/CitizenHeader";
import {
  complaintService,
  type ComplaintCategoryItem,
  type ComplaintItem,
} from "../services/complaint.service";
import { subscribeToComplaintEvents } from "../lib/socket";

function getCategoryIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("leakage")) return <Droplets size={24} color="#0056d2" strokeWidth={2.2} />;
  if (lower.includes("dirty") || lower.includes("sewage"))
    return <Waves size={24} color="#0056d2" strokeWidth={2.2} />;
  if (lower.includes("pressure")) return <Gauge size={24} color="#0056d2" strokeWidth={2.2} />;
  if (lower.includes("quality")) return <FlaskConical size={24} color="#0056d2" strokeWidth={2.2} />;
  if (lower.includes("pump") || lower.includes("pipeline"))
    return <Wrench size={24} color="#0056d2" strokeWidth={2.2} />;
  return <AlertTriangle size={24} color="#0056d2" strokeWidth={2.2} />;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

function isResolvedStatus(status: string): boolean {
  return status === "RESOLVED" || status === "CLOSED";
}

export default function ComplaintsHomeScreen() {
  const router = useRouter();

  const [categories, setCategories] = useState<ComplaintCategoryItem[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cats, listRes] = await Promise.all([
        complaintService.getCategories("Water"),
        complaintService.getMyComplaints({ limit: 10 }),
      ]);
      setCategories(cats);
      setComplaints(listRes.complaints);
    } catch (error) {
      console.warn("[ComplaintsHomeScreen] Failed to load complaints:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToComplaintEvents(() => {
      loadData();
    });
    return unsubscribe;
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleCategoryPress = (category: ComplaintCategoryItem) => {
    router.push({
      pathname: "/(citizen)/submit-complaint" as any,
      params: { categoryId: category.id, category: category.name },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <CitizenHeader title="Municipal Water" />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#0056d2"]} />
        }
      >
        {/* ── Report a Water Issue Hero Card ── */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTitle}>Report a Water Issue</Text>
          <Text style={styles.heroSubtitle}>
            Help us maintain the city's water infrastructure by reporting problems promptly.
          </Text>
          <Pressable
            style={styles.reportBtn}
            onPress={() => router.push("/(citizen)/submit-complaint" as any)}
            accessibilityRole="button"
            accessibilityLabel="Report a Problem"
          >
            <Megaphone size={18} color="#ffffff" strokeWidth={2} />
            <Text style={styles.reportBtnText}>Report a Problem</Text>
          </Pressable>
        </View>

        {/* ── Common Complaints (Dynamic from API) ── */}
        <Text style={styles.sectionHeading}>Common Complaints</Text>

        {loading && categories.length === 0 ? (
          <ActivityIndicator size="small" color="#0056d2" style={{ marginVertical: 20 }} />
        ) : (
          <View style={styles.categoriesGrid}>
            {categories.map((cat) => (
              <Pressable
                key={cat.id}
                style={styles.categoryCard}
                onPress={() => handleCategoryPress(cat)}
                accessibilityRole="button"
              >
                {getCategoryIcon(cat.name)}
                <Text style={styles.categoryName}>{cat.name}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {/* ── My Recent Complaints ── */}
        <View style={styles.recentHeaderRow}>
          <Text style={styles.sectionHeading}>My Recent Complaints</Text>
          <Pressable onPress={handleRefresh}>
            <Text style={styles.viewAllText}>Refresh</Text>
          </Pressable>
        </View>

        {loading && complaints.length === 0 ? (
          <ActivityIndicator size="small" color="#0056d2" style={{ marginVertical: 20 }} />
        ) : complaints.length === 0 ? (
          <View style={styles.complaintCard}>
            <View style={styles.complaintDetailsCol}>
              <Text style={styles.complaintCategoryText}>No complaints submitted yet</Text>
              <Text style={styles.complaintSubText}>
                Tap "Report a Problem" above to lodge your first water complaint.
              </Text>
            </View>
          </View>
        ) : (
          complaints.map((item) => {
            const resolved = isResolvedStatus(item.status);
            const dateStr = new Date(item.createdAt).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            });
            return (
              <Pressable
                key={item.id}
                style={styles.complaintCard}
                onPress={() =>
                  router.push({
                    pathname: "/(citizen)/complaint-details" as any,
                    params: { id: item.id },
                  })
                }
              >
                <View style={styles.complaintLeftIconWrap}>
                  {getCategoryIcon(item.category?.name || "")}
                </View>

                <View style={styles.complaintDetailsCol}>
                  <Text style={styles.complaintCategoryText}>
                    {item.category?.name || "Water Issue"}
                  </Text>
                  <Text style={styles.complaintSubText}>
                    {item.referenceNumber} • {dateStr}
                  </Text>
                  <View
                    style={[
                      styles.statusBadgePill,
                      resolved ? styles.badgeResolved : styles.badgePending,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        resolved ? styles.badgeTextResolved : styles.badgeTextPending,
                      ]}
                    >
                      {formatStatusLabel(item.status)}
                    </Text>
                  </View>
                </View>

                <ChevronRight size={18} color="#475569" />
              </Pressable>
            );
          })
        )}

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

  /* Hero Card */
  heroCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: "center",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0040a1",
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 13,
    color: "#475569",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 8,
  },
  reportBtn: {
    backgroundColor: "#0040a1",
    height: 44,
    borderRadius: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 24,
  },
  reportBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },

  /* Common Complaints */
  sectionHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 14,
  },
  categoriesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  categoryCard: {
    width: "48%",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  categoryName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0f172a",
    textAlign: "center",
  },

  /* My Recent Complaints */
  recentHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  viewAllText: {
    fontSize: 13,
    color: "#0040a1",
    fontWeight: "600",
  },
  complaintCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.02,
    shadowRadius: 4,
    elevation: 1,
  },
  complaintLeftIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  complaintDetailsCol: {
    flex: 1,
    gap: 3,
  },
  complaintCategoryText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0f172a",
  },
  complaintSubText: {
    fontSize: 12,
    color: "#64748b",
  },
  statusBadgePill: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 4,
  },
  badgePending: {
    backgroundColor: "#8df1e0",
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: "600",
  },
  badgeTextPending: {
    fontSize: 11,
    color: "#004d40",
    fontWeight: "600",
  },
  badgeResolved: {
    backgroundColor: "#dcfce7",
  },
  badgeTextResolved: {
    fontSize: 11,
    color: "#166534",
    fontWeight: "600",
  },
});
