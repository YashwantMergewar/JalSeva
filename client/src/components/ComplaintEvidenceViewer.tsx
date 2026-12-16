import { useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { FileText, Play, X } from "lucide-react-native";
import * as WebBrowser from "expo-web-browser";
import type { ComplaintAttachmentItem } from "../services/complaint.service";

interface ComplaintEvidenceViewerProps {
  attachments: ComplaintAttachmentItem[];
}

export default function ComplaintEvidenceViewer({
  attachments,
}: ComplaintEvidenceViewerProps) {
  const [selectedImage, setSelectedImage] = useState<ComplaintAttachmentItem | null>(null);

  const openOriginal = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert("Unable to Open Attachment", "Please try again when you have an internet connection.");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Attached Evidence ({attachments.length})</Text>
      {attachments.length === 0 ? (
        <Text style={styles.empty}>No files attached.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.row}>
            {attachments.map((attachment) => {
              const isImage = attachment.fileType === "IMAGE";
              const isVideo = attachment.fileType === "VIDEO";
              return (
                <Pressable
                  key={attachment.id}
                  style={styles.tile}
                  onPress={() =>
                    isImage
                      ? setSelectedImage(attachment)
                      : openOriginal(attachment.fileUrl)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    isImage
                      ? `View image ${attachment.originalFilename || "attachment"}`
                      : isVideo
                      ? `Play video ${attachment.originalFilename || "attachment"}`
                      : `Open ${attachment.fileType.toLowerCase()} attachment`
                  }
                >
                  {isImage ? (
                    <Image
                      source={{ uri: attachment.fileUrl }}
                      style={styles.thumbnail}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.fileTile}>
                      {isVideo ? (
                        <Play size={24} color="#0040a1" fill="#0040a1" />
                      ) : (
                        <FileText size={24} color="#0040a1" />
                      )}
                      <Text style={styles.fileType}>
                        {isVideo ? "PLAY VIDEO" : attachment.fileType}
                      </Text>
                    </View>
                  )}
                  {attachment.originalFilename ? (
                    <Text style={styles.filename} numberOfLines={1}>
                      {attachment.originalFilename}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}

      <Modal
        visible={selectedImage !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
      >
        <View style={styles.modal}>
          <View style={styles.toolbar}>
            <Text style={styles.toolbarTitle} numberOfLines={1}>
              {selectedImage?.originalFilename || "Complaint image"}
            </Text>
            <Pressable
              onPress={() => setSelectedImage(null)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close image viewer"
            >
              <X size={26} color="#ffffff" />
            </Pressable>
          </View>
          {selectedImage ? (
            <Image
              source={{ uri: selectedImage.fileUrl }}
              style={styles.fullImage}
              resizeMode="contain"
            />
          ) : null}
          {selectedImage ? (
            <Pressable
              style={styles.openOriginalButton}
              onPress={() => {
                const url = selectedImage.fileUrl;
                setSelectedImage(null);
                openOriginal(url);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.openOriginalText}>Open original</Text>
            </Pressable>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8, marginTop: 10 },
  title: { fontSize: 13, fontWeight: "600", color: "#64748b" },
  empty: { fontSize: 13, color: "#94a3b8" },
  row: { flexDirection: "row", gap: 10, paddingRight: 4 },
  tile: { width: 110 },
  thumbnail: {
    width: 110,
    height: 110,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  fileTile: {
    width: 110,
    height: 110,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  fileType: { fontSize: 10, fontWeight: "700", color: "#475569" },
  filename: { fontSize: 11, color: "#475569", marginTop: 4 },
  modal: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    padding: 16,
  },
  toolbar: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 12,
  },
  toolbarTitle: { flex: 1, color: "#ffffff", fontSize: 14, fontWeight: "600" },
  fullImage: { flex: 1, width: "100%" },
  openOriginalButton: {
    alignSelf: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  openOriginalText: { color: "#ffffff", fontSize: 14, fontWeight: "600" },
});
