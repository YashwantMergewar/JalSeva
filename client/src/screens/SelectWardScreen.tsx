import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import {
  Search,
  Info,
  ArrowRight,
} from "lucide-react-native";

import GuestHeader from "../components/guest/GuestHeader";
import WardCard from "../components/guest/WardCard";
import CivicStatusBadge from "../components/guest/CivicStatusBadge";

import { Ward, MUNICIPAL_WARDS } from "../data/mockWards";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COLUMN_GAP = 12;
const HORIZONTAL_PADDING = 16;
const CARD_WIDTH = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - COLUMN_GAP) / 2;

export default function SelectWardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ selectedWardId?: string }>();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedWard, setSelectedWard] = useState<Ward | null>(() => {
    if (params.selectedWardId) {
      return MUNICIPAL_WARDS.find((w) => w.id === params.selectedWardId) || MUNICIPAL_WARDS[0];
    }
    return MUNICIPAL_WARDS[0];
  });

  const [wardsList, setWardsList] = useState<Ward[]>(MUNICIPAL_WARDS);

  React.useEffect(() => {
    import("../services/waterScheduleService").then(({ waterScheduleService }) => {
      waterScheduleService.getWards().then((data) => {
        if (data && data.length > 0) {
          setWardsList(data);
          if (params.selectedWardId) {
            const found = data.find((w) => w.id === params.selectedWardId || String(w.number) === params.selectedWardId);
            if (found) setSelectedWard(found);
          }
        }
      });
    });
  }, [params.selectedWardId]);

  /** Filter wards matching ward name OR ward number */
  const filteredWards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return wardsList;
    return wardsList.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        w.sectorName.toLowerCase().includes(q) ||
        String(w.number).includes(q) ||
        w.code.toLowerCase().includes(q)
    );
  }, [searchQuery, wardsList]);

  const handleSelectWard = useCallback((ward: Ward) => {
    setSelectedWard(ward);
  }, []);

  const handleViewSchedule = useCallback(() => {
    if (!selectedWard) return;
    router.push({
      pathname: "/(tabs)/water-schedule/[wardId]",
      params: { wardId: selectedWard.id },
    } as any);
  }, [selectedWard, router]);

  const renderItem = useCallback(
    ({ item, index }: { item: Ward; index: number }) => {
      const isLeftColumn = index % 2 === 0;
      return (
        <View
          style={[
            styles.cardWrapper,
            isLeftColumn ? { marginRight: COLUMN_GAP / 2 } : { marginLeft: COLUMN_GAP / 2 },
          ]}
        >
          <WardCard
            ward={item}
            isSelected={selectedWard?.id === item.id}
            onSelect={handleSelectWard}
          />
        </View>
      );
    },
    [selectedWard, handleSelectWard]
  );

  const ListHeaderComponent = (
    <>
      {/* ── Top Info Strip ── */}
      <View style={styles.infoStrip}>
        <CivicStatusBadge type="regular-supply" label="CIVIC WATER NETWORK" />
      </View>

      {/* ── Heading ── */}
      <Text style={styles.pageTitle}>Select your ward to continue</Text>
      <Text style={styles.pageSubtitle}>
        Choose from the 15 municipal wards to view water supply timings.
      </Text>

      {/* ── Search Input ── */}
      <View style={styles.searchInputWrap}>
        <Search size={18} color="#737785" strokeWidth={2} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Filter by ward name or number..."
          placeholderTextColor="#737785"
          value={searchQuery}
          onChangeText={setSearchQuery}
          accessibilityLabel="Search wards"
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => setSearchQuery("")}
            hitSlop={10}
            style={styles.clearBtn}
            accessibilityLabel="Clear search"
          >
            <Text style={styles.clearBtnText}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* ── Section Label ── */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionLabel}>
          ALL MUNICIPAL WARDS ({filteredWards.length})
        </Text>
      </View>
    </>
  );

  const ListEmptyComponent = (
    <View style={styles.emptyWrap}>
      <Text style={styles.emptyTitle}>No ward found</Text>
      <Text style={styles.emptySubtitle}>
        Try searching "Ward 5" or just "5"
      </Text>
    </View>
  );

  const ListFooterComponent = (
    <View style={styles.footer}>
      <View style={styles.footerInfoCard}>
        <Info size={15} color="#424654" strokeWidth={2} />
        <Text style={styles.footerInfoText}>
          Water supply schedules are revised weekly by the Jal Board. Selection is stored on this device without registration.
        </Text>
      </View>
      {/* Extra bottom spacing so content isn't hidden by bottom action bar */}
      <View style={{ height: 100 }} />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <GuestHeader title="Water Supply Schedule" showBack />

      <FlatList
        data={filteredWards}
        keyExtractor={(item) => item.id}
        numColumns={2}
        renderItem={renderItem}
        ListHeaderComponent={ListHeaderComponent}
        ListEmptyComponent={ListEmptyComponent}
        ListFooterComponent={ListFooterComponent}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews
      />

      {/* ── Fixed Bottom Action Bar ── */}
      {selectedWard && (
        <SafeAreaView style={styles.bottomBar} edges={["bottom"]}>
          <View style={styles.bottomBarInner}>
            <View style={styles.activeChoiceWrap}>
              <Text style={styles.activeChoiceLabel}>Active Choice:</Text>
              <Text style={styles.activeChoiceValue} numberOfLines={1}>
                {selectedWard.name} ({selectedWard.sectorName})
              </Text>
            </View>

            <Pressable
              style={styles.viewScheduleBtn}
              onPress={handleViewSchedule}
              accessibilityRole="button"
              accessibilityLabel={`View schedule for ${selectedWard.name}`}
            >
              <Text style={styles.viewScheduleBtnText}>View Schedule</Text>
              <ArrowRight size={18} color="#ffffff" strokeWidth={2.5} />
            </Pressable>
          </View>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fbf9f8",
  },
  listContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: 14,
  },
  infoStrip: {
    marginBottom: 12,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1b1c1c",
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  pageSubtitle: {
    fontSize: 14,
    color: "#424654",
    lineHeight: 20,
    marginBottom: 16,
  },
  searchInputWrap: {
    height: 46,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#eae8e7",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    marginBottom: 16,
    gap: 8,
  },
  searchIcon: {
    flexShrink: 0,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1b1c1c",
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 4,
  },
  clearBtnText: {
    fontSize: 13,
    color: "#737785",
    fontWeight: "700",
  },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.5,
  },
  cardWrapper: {
    flex: 1,
  },
  emptyWrap: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1b1c1c",
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#737785",
    textAlign: "center",
  },
  footer: {
    paddingTop: 16,
  },
  footerInfoCard: {
    backgroundColor: "#f0eded",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e4e2e1",
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  footerInfoText: {
    flex: 1,
    fontSize: 12.5,
    color: "#424654",
    lineHeight: 18,
  },
  bottomBar: {
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#eae8e7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 5,
  },
  bottomBarInner: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  activeChoiceWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  activeChoiceLabel: {
    fontSize: 12,
    color: "#737785",
    fontWeight: "600",
  },
  activeChoiceValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0040a1",
    flex: 1,
  },
  viewScheduleBtn: {
    height: 50,
    backgroundColor: "#0040a1",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#0040a1",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  viewScheduleBtnText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
});
