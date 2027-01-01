import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Button } from "./Button";
import { t } from "./i18n";
import { useUI } from "./theme";

import type { ReactNode } from "react";

/** what each gesture does: the tablet's shortcut list */
export const GESTURES: [string, string][] = [
  ["Pen", "Writes, or does what the tool does"],
  ["Pen's eraser end", "Erases, with any tool but Hand"],
  ["Pen's side button + tap or drag", "Adds to the selection, or removes"],
  ["Pen's side button held still", "Opens the long-press menu (Select)"],
  ["One finger", 'Scrolls (draws with "Finger draws" on)'],
  ["Two fingers", "Scroll and zoom"],
  ["Two-finger tap", "Undo"],
  ["Three-finger tap", "Redo"],
  ["Finger held still", "Opens the long-press menu"],
  ["Drag a shape out of the toolbar", "Places it where it is let go"],
  ["Palm on the screen", "Ignored while the pen writes"],
];

/** A sheet from the bottom, that scrolls, with Close. */
export const Sheet = ({
  onClose,
  children,
}: {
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
        <ScrollView contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
        <Button label="Close" onPress={onClose} />
      </View>
    </Modal>
  );
};

export const SheetTitle = ({ children }: { children: string }) => {
  const ui = useUI();
  return (
    <Text style={[styles.title, { color: ui.text }]} accessibilityRole="header">
      {t(children)}
    </Text>
  );
};

/** V11, V12: the gestures, and the keys of a hardware keyboard. */
export const HelpSheet = ({
  keys,
  onClose,
}: {
  keys: [string, string][];
  onClose: () => void;
}) => {
  const ui = useUI();
  const table = (rows: [string, string][]) =>
    rows.map(([what, does]) => (
      <View key={what} style={styles.row} accessible>
        <Text style={[styles.what, { color: ui.text }]}>{what}</Text>
        <Text style={[styles.does, { color: ui.muted }]}>{does}</Text>
      </View>
    ));
  return (
    <Sheet onClose={onClose}>
      <SheetTitle>Gestures</SheetTitle>
      {table(GESTURES)}
      <SheetTitle>With a keyboard</SheetTitle>
      {table(keys)}
    </Sheet>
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
    gap: 8,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  content: { gap: 8 },
  title: { fontSize: 18, fontWeight: "600", marginTop: 8 },
  row: { flexDirection: "row", gap: 16 },
  what: { flex: 1, fontSize: 16 },
  does: { flex: 1, fontSize: 16 },
});
