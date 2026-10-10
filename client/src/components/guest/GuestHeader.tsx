import React, { useState } from "react";
import { View, Text, StyleSheet, Pressable, Modal } from "react-native";
import { ArrowLeft, Droplets, User, LogIn, UserPlus, X, ShieldCheck } from "lucide-react-native";
import { useRouter } from "expo-router";

interface GuestHeaderProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  subtitle?: string;
}

export default function GuestHeader({
  title = "Water Supply Schedule",
  showBack = true,
  onBack,
  subtitle,
}: GuestHeaderProps) {
  const router = useRouter();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <>
      <View style={styles.headerContainer}>
        {/* Left: Back button or placeholder */}
        <View style={styles.leftContainer}>
          {showBack ? (
            <Pressable
              onPress={handleBack}
              style={styles.backButton}
              hitSlop={12}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <ArrowLeft size={22} color="#1b1c1c" strokeWidth={2} />
            </Pressable>
          ) : (
            <View style={styles.backPlaceholder} />
          )}

          {/* Jal Seva droplet logo & Title */}
          <View style={styles.brandRow}>
            <View style={styles.logoBadge}>
              <Droplets size={18} color="#ffffff" strokeWidth={2.2} />
            </View>
            <View style={styles.titleWrap}>
              <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Right: Guest profile circle button */}
        <Pressable
          onPress={() => setShowAuthModal(true)}
          style={styles.profileCircle}
          hitSlop={10}
          accessibilityLabel="Guest profile options"
          accessibilityRole="button"
        >
          <User size={18} color="#ffffff" strokeWidth={2.2} />
        </Pressable>
      </View>

      {/* Guest Citizen Info Modal */}
      <Modal
        visible={showAuthModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAuthModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalBadgeRow}>
                <View style={styles.modalIconWrap}>
                  <ShieldCheck size={20} color="#0040a1" strokeWidth={2.2} />
                </View>
                <Text style={styles.modalTitle}>Guest Citizen Access</Text>
              </View>
              <Pressable
                onPress={() => setShowAuthModal(false)}
                hitSlop={10}
                style={styles.closeBtn}
                accessibilityLabel="Close"
              >
                <X size={20} color="#424654" />
              </Pressable>
            </View>

            <Text style={styles.modalBody}>
              You are currently viewing public municipal distribution rosters as an unauthenticated Guest Citizen.
            </Text>

            <View style={styles.guestNoticeBox}>
              <Text style={styles.guestNoticeText}>
                • View public water schedules: <Text style={styles.bold}>Available</Text>{"\n"}
                • View emergency helpline: <Text style={styles.bold}>Available</Text>{"\n"}
                • SMS alerts & grievance lodging: <Text style={styles.bold}>Login Required</Text>
              </Text>
            </View>

            <Pressable
              style={styles.modalLoginBtn}
              onPress={() => {
                setShowAuthModal(false);
                router.push("/login");
              }}
            >
              <LogIn size={18} color="#ffffff" strokeWidth={2} />
              <Text style={styles.modalLoginBtnText}>Login to Citizen Portal</Text>
            </Pressable>

            <Pressable
              style={styles.modalRegisterBtn}
              onPress={() => {
                setShowAuthModal(false);
                router.push("/register");
              }}
            >
              <UserPlus size={18} color="#0040a1" strokeWidth={2} />
              <Text style={styles.modalRegisterBtnText}>Register New Account</Text>
            </Pressable>

            <Pressable
              style={styles.modalDismissBtn}
              onPress={() => setShowAuthModal(false)}
            >
              <Text style={styles.modalDismissText}>Continue as Guest</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#eae8e7",
  },
  leftContainer: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  backPlaceholder: {
    width: 4,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  titleWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1b1c1c",
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 11,
    color: "#737785",
    marginTop: 1,
  },
  profileCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#0040a1",
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  modalBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#dae2ff",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  closeBtn: {
    padding: 4,
  },
  modalBody: {
    fontSize: 14,
    color: "#424654",
    lineHeight: 20,
    marginBottom: 14,
  },
  guestNoticeBox: {
    backgroundColor: "#f5f3f3",
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  guestNoticeText: {
    fontSize: 13,
    color: "#1b1c1c",
    lineHeight: 20,
  },
  bold: {
    fontWeight: "600",
  },
  modalLoginBtn: {
    height: 44,
    backgroundColor: "#0040a1",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  modalLoginBtnText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  modalRegisterBtn: {
    height: 44,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#0040a1",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 12,
  },
  modalRegisterBtnText: {
    color: "#0040a1",
    fontSize: 14,
    fontWeight: "600",
  },
  modalDismissBtn: {
    paddingVertical: 8,
    alignItems: "center",
  },
  modalDismissText: {
    color: "#737785",
    fontSize: 13,
    fontWeight: "500",
  },
});
