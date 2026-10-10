import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  FlatList,
} from "react-native";
import {
  Building2,
  Compass,
  ChevronsUpDown,
  Clock,
  Droplets,
  ArrowRight,
  Check,
  X,
} from "lucide-react-native";
import { Ward, MUNICIPAL_WARDS } from "../../data/mockWards";
import { ScheduleItem } from "../../data/mockWaterSchedules";
import CivicStatusBadge from "./CivicStatusBadge";

interface CitizenServiceDeskCardProps {
  selectedWard: Ward;
  onSelectWard: (ward: Ward) => void;
  todaySchedule?: ScheduleItem;
  onViewFullSchedule: () => void;
  onOpenBrowseWards?: () => void;
}

export default function CitizenServiceDeskCard({
  selectedWard,
  onSelectWard,
  todaySchedule,
  onViewFullSchedule,
}: CitizenServiceDeskCardProps) {
  const [showPickerModal, setShowPickerModal] = useState(false);

  const slotStartTime = todaySchedule?.startTime || "06:00 AM";
  const slotEndTime = todaySchedule?.endTime || "08:30 AM";
  const slotStatus = todaySchedule?.status || "Regular";

  return (
    <>
      <View style={styles.cardContainer}>
        {/* Header with Civic Icon & Title */}
        <View style={styles.cardHeader}>
          <View style={styles.headerIconWrap}>
            <Building2 size={22} color="#0040a1" strokeWidth={2} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.cardTitle}>Citizen Service Desk</Text>
            <Text style={styles.cardDescription}>
              Select your ward to view the scheduled water supply timing.
            </Text>
          </View>
        </View>

        {/* Ward Selector Label */}
        <Text style={styles.fieldLabel}>Select Municipal Ward / Mohalla</Text>

        {/* Ward Selector Pressable */}
        <Pressable
          style={styles.wardSelector}
          onPress={() => setShowPickerModal(true)}
          accessibilityRole="button"
          accessibilityLabel={`Selected ward: ${selectedWard.fullName}. Tap to change.`}
        >
          <View style={styles.selectorLeft}>
            <Compass size={18} color="#0040a1" strokeWidth={2} />
            <Text style={styles.selectorText} numberOfLines={1}>
              {selectedWard.fullName}
            </Text>
          </View>
          <ChevronsUpDown size={18} color="#737785" />
        </Pressable>

        {/* Today's Operating Slot Preview Box */}
        <View style={styles.slotPreviewBox}>
          <View style={styles.slotTopRow}>
            <Text style={styles.slotLabel}>TODAY'S OPERATING SLOT</Text>
            {slotStatus === "Delayed" ? (
              <CivicStatusBadge type="delayed" label="DELAYED" />
            ) : (
              <CivicStatusBadge type="regular-pressure" label="Regular Pressure" />
            )}
          </View>

          <View style={styles.slotTimeRow}>
            <Clock size={20} color="#0040a1" strokeWidth={2.2} />
            <Text style={styles.slotTimeText}>
              {slotStartTime} - {slotEndTime}
            </Text>
          </View>

          <View style={styles.slotSubRow}>
            <Droplets size={14} color="#006b5f" strokeWidth={2} />
            <Text style={styles.slotSubText} numberOfLines={1}>
              {todaySchedule?.lineType || "Direct line municipal supply"} • {todaySchedule?.duration || "1 hour active distribution"}
            </Text>
          </View>
        </View>

        {/* View Full Schedule Button */}
        <Pressable
          style={styles.primaryActionBtn}
          onPress={onViewFullSchedule}
          accessibilityRole="button"
          accessibilityLabel={`View full schedule for ${selectedWard.name}`}
        >
          <Text style={styles.primaryActionBtnText}>View Full Schedule</Text>
          <ArrowRight size={18} color="#ffffff" strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* Ward Selection Quick Modal */}
      <Modal
        visible={showPickerModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPickerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Choose Municipal Ward</Text>
              <Pressable
                onPress={() => setShowPickerModal(false)}
                hitSlop={10}
                style={styles.modalCloseBtn}
                accessibilityLabel="Close picker"
              >
                <X size={20} color="#424654" />
              </Pressable>
            </View>

            <FlatList
              data={MUNICIPAL_WARDS}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected = item.id === selectedWard.id;
                return (
                  <Pressable
                    style={[
                      styles.wardItem,
                      isSelected && styles.wardItemSelected,
                    ]}
                    onPress={() => {
                      onSelectWard(item);
                      setShowPickerModal(false);
                    }}
                  >
                    <View style={styles.wardItemLeft}>
                      <View
                        style={[
                          styles.wardCodeBadge,
                          isSelected && styles.wardCodeBadgeSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.wardCodeText,
                            isSelected && styles.wardCodeTextSelected,
                          ]}
                        >
                          {item.code}
                        </Text>
                      </View>
                      <View>
                        <Text
                          style={[
                            styles.wardItemName,
                            isSelected && styles.wardItemNameSelected,
                          ]}
                        >
                          {item.name}
                        </Text>
                        <Text style={styles.wardItemSector}>{item.sectorName}</Text>
                      </View>
                    </View>
                    {isSelected && <Check size={18} color="#0040a1" strokeWidth={2.5} />}
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#eae8e7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 14,
  },
  headerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#dae2ff",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  headerTextWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1b1c1c",
    letterSpacing: -0.2,
  },
  cardDescription: {
    fontSize: 13,
    color: "#424654",
    marginTop: 2,
    lineHeight: 18,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#424654",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  wardSelector: {
    height: 48,
    backgroundColor: "#f5f3f3",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e4e2e1",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  selectorLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  selectorText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1b1c1c",
    flex: 1,
  },
  slotPreviewBox: {
    backgroundColor: "#f5f3f3",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  slotTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  slotLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#737785",
    letterSpacing: 0.6,
  },
  slotTimeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  slotTimeText: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1b1c1c",
    letterSpacing: -0.3,
  },
  slotSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  slotSubText: {
    fontSize: 12,
    color: "#424654",
    flex: 1,
  },
  primaryActionBtn: {
    height: 48,
    backgroundColor: "#0040a1",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#0040a1",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  primaryActionBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "75%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  modalCloseBtn: {
    padding: 4,
  },
  wardItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: "#fbf9f8",
    borderWidth: 1,
    borderColor: "#eae8e7",
  },
  wardItemSelected: {
    backgroundColor: "#dae2ff",
    borderColor: "#0040a1",
  },
  wardItemLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  wardCodeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#eae8e7",
  },
  wardCodeBadgeSelected: {
    backgroundColor: "#0040a1",
  },
  wardCodeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#424654",
  },
  wardCodeTextSelected: {
    color: "#ffffff",
  },
  wardItemName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1b1c1c",
  },
  wardItemNameSelected: {
    color: "#0040a1",
  },
  wardItemSector: {
    fontSize: 12,
    color: "#737785",
  },
});
