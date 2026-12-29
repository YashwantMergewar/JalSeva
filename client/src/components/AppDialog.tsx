import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

export interface AppDialogButton {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void | Promise<void>;
}

interface DialogState {
  visible: boolean;
  title: string;
  message?: string;
  buttons: AppDialogButton[];
}

type DialogListener = (state: DialogState) => void;

let listener: DialogListener | null = null;

export const AppAlert = {
  alert(
    title: string,
    message?: string,
    buttons?: AppDialogButton[]
  ): void {
    const resolvedButtons: AppDialogButton[] =
      buttons && buttons.length > 0
        ? buttons
        : [{ text: "OK", style: "default" }];

    if (listener) {
      listener({
        visible: true,
        title,
        message,
        buttons: resolvedButtons,
      });
    }
  },
};

export function AppDialogHost() {
  const [dialog, setDialog] = useState<DialogState>({
    visible: false,
    title: "",
    message: undefined,
    buttons: [],
  });

  useEffect(() => {
    listener = setDialog;
    return () => {
      if (listener === setDialog) {
        listener = null;
      }
    };
  }, []);

  const close = () => {
    setDialog((prev) => ({ ...prev, visible: false }));
  };

  const handleButtonPress = (btn: AppDialogButton) => {
    close();
    if (btn.onPress) {
      void btn.onPress();
    }
  };

  const isStacked = dialog.buttons.length > 2;

  return (
    <Modal
      visible={dialog.visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={close}
    >
      <Pressable style={styles.backdrop} onPress={close}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>{dialog.title}</Text>

          {dialog.message ? (
            <ScrollView
              style={styles.messageScroll}
              contentContainerStyle={styles.messageContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.message}>{dialog.message}</Text>
            </ScrollView>
          ) : null}

          <View
            style={[
              styles.actionsRow,
              isStacked && styles.actionsColumn,
            ]}
          >
            {dialog.buttons.map((btn, idx) => {
              const isCancel = btn.style === "cancel";
              const isDestructive = btn.style === "destructive";
              return (
                <Pressable
                  key={`${btn.text}-${idx}`}
                  style={[
                    styles.btn,
                    !isStacked && styles.btnFlex,
                    isCancel
                      ? styles.btnCancel
                      : isDestructive
                      ? styles.btnDestructive
                      : styles.btnPrimary,
                  ]}
                  onPress={() => handleButtonPress(btn)}
                >
                  <Text
                    style={[
                      styles.btnText,
                      isCancel
                        ? styles.btnTextCancel
                        : styles.btnTextSolid,
                    ]}
                    numberOfLines={1}
                  >
                    {btn.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.52)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    lineHeight: 24,
    marginBottom: 10,
  },
  messageScroll: {
    maxHeight: 240,
    marginBottom: 20,
  },
  messageContent: {
    paddingRight: 2,
  },
  message: {
    fontSize: 14,
    color: "#475569",
    lineHeight: 21,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
  },
  actionsColumn: {
    flexDirection: "column",
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
  },
  btnFlex: {
    flex: 1,
  },
  btnCancel: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  btnPrimary: {
    backgroundColor: "#0040a1",
  },
  btnDestructive: {
    backgroundColor: "#dc2626",
  },
  btnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  btnTextCancel: {
    color: "#334155",
  },
  btnTextSolid: {
    color: "#ffffff",
  },
});
