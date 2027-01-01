import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button } from "./Button";
import { Icon } from "./icons";
import { useUI } from "./theme";

import type { ReactNode } from "react";

/** A sheet at the bottom of the screen; a tap above it closes it. */
export const Sheet = ({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  const ui = useUI();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { backgroundColor: ui.bar }]}>
        <View style={[styles.grabber, { backgroundColor: ui.border }]} />
        <View style={styles.close}>
          <Button label="Close" isFlat onPress={onClose}>
            <Icon name="close" />
          </Button>
        </View>
        <Text style={[styles.title, { color: ui.text }]}>{title}</Text>
        <ScrollView contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
};

/** a row of buttons or choices in a sheet, with its name */
export const SheetRow = ({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) => {
  const ui = useUI();
  return (
    <View style={styles.row}>
      {label && (
        <Text style={[styles.label, { color: ui.muted }]}>{label}</Text>
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    maxHeight: "80%",
    padding: 16,
    gap: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: "center" },
  // (the title stays in the middle)
  close: { position: "absolute", top: 8, right: 8, zIndex: 1 },
  title: { fontSize: 18, fontWeight: "600", alignSelf: "center" },
  content: { gap: 12, alignItems: "center" },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  label: { fontSize: 16, minWidth: 120 },
});
