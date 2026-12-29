import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Modal,
  Image,
} from "react-native";
import { AppAlert as Alert } from "../components/AppDialog";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  ChevronDown,
  Camera,
  Video,
  Send,
  Navigation,
  CheckCircle2,
  X,
  Trash2,
  Image as ImageIcon,
} from "lucide-react-native";
import CitizenHeader from "../components/CitizenHeader";
import {
  complaintService,
  type ComplaintCategoryItem,
} from "../services/complaint.service";

interface EvidenceFile {
  uri: string;
  name: string;
  type: string;
  isVideo: boolean;
}

const MAX_EVIDENCE_FILES = 5;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

function inferMimeType(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) {
    return asset.mimeType === "image/jpg" ? "image/jpeg" : asset.mimeType;
  }
  const lowerUri = asset.uri.toLowerCase();
  if (lowerUri.endsWith(".png")) return "image/png";
  if (lowerUri.endsWith(".webp")) return "image/webp";
  if (lowerUri.endsWith(".heic")) return "image/heic";
  if (lowerUri.endsWith(".mp4")) return "video/mp4";
  if (lowerUri.endsWith(".mov")) return "video/quicktime";
  if (lowerUri.endsWith(".3gp")) return "video/3gpp";
  return asset.type === "video" ? "video/mp4" : "image/jpeg";
}

function inferFileName(asset: ImagePicker.ImagePickerAsset, mimeType: string): string {
  if (asset.fileName) return asset.fileName;
  const ext = mimeType.split("/")[1]?.replace("quicktime", "mov") || "jpg";
  return `evidence_${Date.now()}.${ext}`;
}

export default function SubmitComplaintScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();

  const [categories, setCategories] = useState<ComplaintCategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    (params.categoryId as string) || ""
  );
  const [category, setCategory] = useState<string>(
    (params.category as string) || ""
  );
  const [description, setDescription] = useState("");
  const [areaLocation, setAreaLocation] = useState(
    (params.location as string) || ""
  );
  const [pincode, setPincode] = useState("");
  const [landmark, setLandmark] = useState("");
  const [evidenceList, setEvidenceList] = useState<EvidenceFile[]>([]);

  const [detectingLocation, setDetectingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);

  useEffect(() => {
    if (typeof params.categoryId === "string" && params.categoryId) {
      setSelectedCategoryId(params.categoryId);
    }
    if (typeof params.category === "string" && params.category) {
      setCategory(params.category);
    }
  }, [params.categoryId, params.category]);

  const loadCategories = React.useCallback(() => {
    setLoadingCategories(true);
    complaintService
      .getCategories("Water")
      .then((cats) => {
        setCategories(cats);
        if (typeof params.categoryId === "string" && params.categoryId && !params.category) {
          const found = cats.find((c) => c.id === params.categoryId);
          if (found) setCategory(found.name);
        } else if (typeof params.category === "string" && params.category && !params.categoryId) {
          const found = cats.find(
            (c) => c.name.toLowerCase() === String(params.category).toLowerCase()
          );
          if (found) setSelectedCategoryId(found.id);
        }
      })
      .catch((err) => {
        console.warn("[SubmitComplaintScreen] Failed to fetch categories:", err);
      })
      .finally(() => {
        setLoadingCategories(false);
      });
  }, [params.categoryId, params.category]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const appendAssets = (assets: ImagePicker.ImagePickerAsset[]) => {
    const remainingSlots = MAX_EVIDENCE_FILES - evidenceList.length;
    if (remainingSlots <= 0) {
      Alert.alert("Limit Reached", `You can attach up to ${MAX_EVIDENCE_FILES} evidence files.`);
      return;
    }

    if (assets.length > remainingSlots) {
      Alert.alert(
        "Upload Limit",
        `You can attach up to ${MAX_EVIDENCE_FILES} files per complaint. Only the first ${remainingSlots} selected file(s) will be added.`
      );
    }

    const nextFiles: EvidenceFile[] = [];
    for (const asset of assets.slice(0, remainingSlots)) {
      if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE_BYTES) {
        Alert.alert(
          "File Too Large",
          `${asset.fileName || "Selected file"} exceeds the 10MB limit.`
        );
        continue;
      }
      const mimeType = inferMimeType(asset);
      const name = inferFileName(asset, mimeType);
      nextFiles.push({
        uri: asset.uri,
        name,
        type: mimeType,
        isVideo: mimeType.startsWith("video/"),
      });
    }

    if (nextFiles.length > 0) {
      setEvidenceList((prev) => [...prev, ...nextFiles]);
    }
  };

  const handleOpenCamera = async (mediaMode: "photo" | "video") => {
    setShowEvidenceModal(false);
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Camera Permission Required",
          "Please allow camera access in your device settings to capture evidence."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mediaMode === "video" ? ["videos"] : ["images"],
        quality: 0.8,
        videoMaxDuration: 30,
      });

      if (!result.canceled && result.assets?.length) {
        appendAssets(result.assets);
      }
    } catch (error: any) {
      Alert.alert("Camera Error", error?.message || "Unable to open camera.");
    }
  };

  const handleOpenGallery = async () => {
    setShowEvidenceModal(false);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Gallery Permission Required",
          "Please allow media library access in your device settings to attach files."
        );
        return;
      }

      const remainingSlots = MAX_EVIDENCE_FILES - evidenceList.length;
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        allowsMultipleSelection: remainingSlots > 1,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length) {
        appendAssets(result.assets);
      }
    } catch (error: any) {
      Alert.alert("Gallery Error", error?.message || "Unable to open media gallery.");
    }
  };

  const handleAddEvidence = () => {
    if (evidenceList.length >= MAX_EVIDENCE_FILES) {
      Alert.alert("Limit Reached", `You can attach up to ${MAX_EVIDENCE_FILES} evidence files.`);
      return;
    }
    setShowEvidenceModal(true);
  };

  const handleRemoveEvidence = (index: number) => {
    setEvidenceList(evidenceList.filter((_, i) => i !== index));
  };

  const handleAutoDetectLocation = () => {
    setDetectingLocation(true);
    setTimeout(() => {
      setDetectingLocation(false);
      Alert.alert(
        "Enter Location Manually",
        "GPS auto-detection is not configured on this device. Please enter your Area / Locality and 6-digit Pincode manually."
      );
    }, 300);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    if (!selectedCategoryId) {
      Alert.alert("Category Required", "Please select a complaint type from the dropdown.");
      return;
    }
    if (description.trim().length < 10) {
      Alert.alert("Description Too Short", "Please provide at least 10 characters describing the problem.");
      return;
    }
    if (areaLocation.trim().length < 2) {
      Alert.alert("Location Required", "Please enter the Area / Locality.");
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(pincode.trim())) {
      Alert.alert("Invalid Pincode", "Please enter a valid 6-digit Indian pincode.");
      return;
    }

    const payload = {
      categoryId: selectedCategoryId,
      description: description.trim(),
      locationArea: areaLocation.trim(),
      locationPincode: pincode.trim(),
      locationLandmark: landmark.trim() || undefined,
      evidenceFiles: evidenceList.map(({ uri, name, type }) => ({ uri, name, type })),
    };

    setSubmitting(true);
    setSelectedCategoryId("");
    setCategory("");
    setDescription("");
    setAreaLocation("");
    setPincode("");
    setLandmark("");
    setEvidenceList([]);

    try {
      const created = await complaintService.submitComplaint(payload);

      Alert.alert(
        "Complaint Submitted",
        `Complaint #${created.referenceNumber} has been logged successfully.`,
        [
          {
            text: "View Complaint",
            onPress: () =>
              router.replace({
                pathname: "/(citizen)/complaint-details" as any,
                params: { id: created.id },
              }),
          },
        ]
      );
    } catch (error: any) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Could not submit complaint. Please try again.";
      Alert.alert("Error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <CitizenHeader title="Municipal Water" />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Screen Heading (Screenshot 3 Match) ── */}
        <Text style={styles.screenTitle}>Submit Complaint</Text>
        <Text style={styles.screenSubtitle}>
          Please provide details about the water-related issue in your area.
        </Text>

        {/* ── Form Card ── */}
        <View style={styles.formCard}>
          {/* 1. Complaint Type */}
          <Text style={styles.fieldLabel}>Complaint Type</Text>
          <Pressable
            style={styles.dropdownBtn}
            onPress={() => {
              if (categories.length === 0) {
                loadCategories();
              }
              setShowCategoryModal(true);
            }}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.dropdownText,
                !category && styles.dropdownPlaceholder,
              ]}
            >
              {category || "Select an issue category"}
            </Text>
            <ChevronDown size={20} color="#334155" />
          </Pressable>

          {/* 2. Description */}
          <Text style={styles.fieldLabel}>Description</Text>
          <TextInput
            style={styles.textArea}
            multiline
            numberOfLines={4}
            placeholder="Provide detailed information about the problem..."
            placeholderTextColor="#94a3b8"
            value={description}
            onChangeText={setDescription}
          />

          {/* 3. Location */}
          <Text style={styles.fieldLabel}>Location</Text>

          {/* Auto-detect Mint Pill Button */}
          <Pressable
            style={styles.autoDetectBtn}
            onPress={handleAutoDetectLocation}
            disabled={detectingLocation}
            accessibilityRole="button"
          >
            {detectingLocation ? (
              <ActivityIndicator color="#004d40" size="small" />
            ) : (
              <>
                <Navigation size={18} color="#004d40" strokeWidth={2.2} />
                <Text style={styles.autoDetectBtnText}>Auto-detect</Text>
              </>
            )}
          </Pressable>

          <TextInput
            style={styles.inputField}
            placeholder="Area / Locality"
            placeholderTextColor="#94a3b8"
            value={areaLocation}
            onChangeText={setAreaLocation}
          />

          <TextInput
            style={styles.inputField}
            placeholder="Pincode"
            placeholderTextColor="#94a3b8"
            keyboardType="number-pad"
            maxLength={6}
            value={pincode}
            onChangeText={setPincode}
          />

          <TextInput
            style={styles.inputField}
            placeholder="Landmark (Optional)"
            placeholderTextColor="#94a3b8"
            value={landmark}
            onChangeText={setLandmark}
          />

          {/* 4. Evidence (Optional) */}
          <Text style={styles.fieldLabel}>Evidence (Optional)</Text>

          <Pressable
            style={styles.dashedUploadBox}
            onPress={handleAddEvidence}
            accessibilityRole="button"
          >
            <View style={styles.uploadIconsRow}>
              <Camera size={26} color="#0f172a" strokeWidth={1.8} />
              <Video size={26} color="#0f172a" strokeWidth={1.8} />
            </View>
            <Text style={styles.uploadLinkText}>
              Tap to upload photos or videos
            </Text>
            <Text style={styles.uploadLimitText}>
              {evidenceList.length}/{MAX_EVIDENCE_FILES} attached - Up to 10MB each
            </Text>
          </Pressable>

          {/* Attached Files List */}
          {evidenceList.map((file, idx) => (
            <View key={`${file.uri}-${idx}`} style={styles.evidenceItem}>
              {file.isVideo ? (
                <Video size={18} color="#0040a1" />
              ) : (
                <Image
                  source={{ uri: file.uri }}
                  style={{ width: 32, height: 32, borderRadius: 6 }}
                />
              )}
              <Text style={styles.evidenceItemText} numberOfLines={1}>
                {file.name}
              </Text>
              <Pressable onPress={() => handleRemoveEvidence(idx)} hitSlop={8}>
                <Trash2 size={15} color="#ba1a1a" />
              </Pressable>
            </View>
          ))}

          {/* 5. Submit Complaint Button */}
          <Pressable
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Send size={18} color="#ffffff" strokeWidth={2} />
                <Text style={styles.submitBtnText}>Submit Complaint</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ── Category Dropdown Modal ── */}
      <Modal
        visible={showCategoryModal}
        animationType="slide"
        transparent={true}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select an issue category</Text>
              <Pressable onPress={() => setShowCategoryModal(false)} hitSlop={10}>
                <X size={20} color="#64748b" />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 360 }}>
              {loadingCategories ? (
                <ActivityIndicator size="small" color="#0040a1" style={{ marginVertical: 24 }} />
              ) : categories.length === 0 ? (
                <Text style={{ textAlign: "center", color: "#64748b", paddingVertical: 20 }}>
                  No active categories available.
                </Text>
              ) : (
                categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[
                      styles.modalItem,
                      selectedCategoryId === cat.id && styles.modalItemSelected,
                    ]}
                    onPress={() => {
                      setSelectedCategoryId(cat.id);
                      setCategory(cat.name);
                      setShowCategoryModal(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalItemText,
                        selectedCategoryId === cat.id && styles.modalItemTextSelected,
                      ]}
                    >
                      {cat.name}
                    </Text>
                    {selectedCategoryId === cat.id && <CheckCircle2 size={18} color="#0040a1" />}
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Evidence Source Modal (Camera / Video / Gallery) ── */}
      <Modal
        visible={showEvidenceModal}
        animationType="slide"
        transparent={true}
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setShowEvidenceModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(insets.bottom, 20) + 12 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Attach Evidence</Text>
              <Pressable onPress={() => setShowEvidenceModal(false)} hitSlop={10}>
                <X size={20} color="#64748b" />
              </Pressable>
            </View>

            <Pressable
              style={styles.modalItem}
              onPress={() => handleOpenCamera("photo")}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Camera size={20} color="#0040a1" />
                <Text style={styles.modalItemText}>Take Photo with Camera</Text>
              </View>
            </Pressable>

            <Pressable
              style={styles.modalItem}
              onPress={() => handleOpenCamera("video")}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Video size={20} color="#0040a1" />
                <Text style={styles.modalItemText}>Record Video with Camera</Text>
              </View>
            </Pressable>

            <Pressable
              style={styles.modalItem}
              onPress={handleOpenGallery}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <ImageIcon size={20} color="#0040a1" />
                <Text style={styles.modalItemText}>Choose from Gallery</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  screenTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#0040a1",
    marginBottom: 4,
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 18,
    marginBottom: 20,
  },

  /* Form Card */
  formCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    padding: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
    gap: 12,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 4,
  },

  /* Dropdown */
  dropdownBtn: {
    height: 50,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
  },
  dropdownText: {
    fontSize: 14,
    color: "#0f172a",
  },
  dropdownPlaceholder: {
    color: "#64748b",
  },

  /* Text Area */
  textArea: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 110,
    fontSize: 14,
    color: "#0f172a",
    textAlignVertical: "top",
  },

  /* Auto-detect Button */
  autoDetectBtn: {
    backgroundColor: "#8df1e0", // Mint teal from screenshot
    height: 46,
    borderRadius: 23,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  autoDetectBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#004d40",
  },

  /* Input Field */
  inputField: {
    height: 50,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 14,
    color: "#0f172a",
    backgroundColor: "#ffffff",
  },

  /* Dashed Upload Box */
  dashedUploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    gap: 6,
  },
  uploadIconsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 4,
  },
  uploadLinkText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#0056d2",
  },
  uploadLimitText: {
    fontSize: 12,
    color: "#64748b",
  },

  /* Evidence List */
  evidenceItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  evidenceItemText: {
    fontSize: 13,
    color: "#0040a1",
    flex: 1,
    marginLeft: 8,
  },

  /* Submit Button */
  submitBtn: {
    backgroundColor: "#0040a1",
    height: 48,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
    marginBottom: 4,
  },
  submitBtnDisabled: {
    backgroundColor: "#94a3b8",
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#ffffff",
  },

  /* Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 14,
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0f172a",
  },
  modalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  modalItemSelected: {
    backgroundColor: "#eff6ff",
  },
  modalItemText: {
    fontSize: 14,
    color: "#334155",
  },
  modalItemTextSelected: {
    color: "#0040a1",
    fontWeight: "700",
  },
});
