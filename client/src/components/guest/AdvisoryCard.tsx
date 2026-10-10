import React from "react";
import { View, Text, StyleSheet, Pressable, Linking } from "react-native";
import { Megaphone, Phone } from "lucide-react-native";

interface AdvisoryCardProps {
  title?: string;
  body?: string;
  helpline?: string;
}

export default function AdvisoryCard({
  title = "Municipal Operating Advisory",
  body = "Schedules may be changed by the Water Department when required due to pipeline maintenance or seasonal rationing. Citizen alerts will be posted in advance.",
  helpline,
}: AdvisoryCardProps) {
  const handleCall = () => {
    if (helpline) {
      Linking.openURL(`tel:${helpline}`).catch(() => {});
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.iconCircle}>
          <Megaphone size={18} color="#424654" strokeWidth={2} />
        </View>
        <Text style={styles.title}>{title}</Text>
      </View>

      <Text style={styles.body}>{body}</Text>

      {helpline ? (
        <Pressable
          style={styles.helplineLink}
          onPress={handleCall}
          accessibilityRole="button"
          accessibilityLabel={`Call helpline: ${helpline}`}
        >
          <Phone size={14} color="#0040a1" strokeWidth={2} />
          <Text style={styles.helplineText}>
            Toll-Free Helpline: <Text style={styles.helplineBold}>{helpline}</Text>
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#f0eded",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e4e2e1",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#1b1c1c",
  },
  body: {
    fontSize: 13,
    color: "#424654",
    lineHeight: 19,
  },
  helplineLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#e4e2e1",
  },
  helplineText: {
    fontSize: 12.5,
    color: "#0040a1",
    fontWeight: "500",
  },
  helplineBold: {
    fontWeight: "700",
  },
});
