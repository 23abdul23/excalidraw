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
import { Icon } from "./icons";
import { useUI } from "./theme";

import type { ReactNode } from "react";

/** A command of the menu; with `isOn`, a setting that it turns on or off. */
export type MainMenuItem = {
  label: string;
  onPress: () => void;
  isOn?: boolean;
  /** the menu stays open after it (as for settings) */
  keepsOpen?: boolean;
};

/** The app's menu, in a sheet at the side: settings and commands. */
export const MainMenu = ({
  items,
  children,
  onClose,
}: {
  items: MainMenuItem[];
  /** more, below the items (as the canvas colours) */
  children?: ReactNode;
  onClose: () => void;
}) => {
  const ui = useUI();
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.row}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityLabel="Close the menu"
        />
        <ScrollView
          style={[styles.sheet, { backgroundColor: ui.bar }]}
          contentContainerStyle={styles.content}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: ui.text }]}>{t("Menu")}</Text>
            <Button label="Close the menu" isFlat onPress={onClose}>
              <Icon name="close" />
            </Button>
          </View>
          {items.map(({ label, onPress, isOn, keepsOpen }) => (
            <Button
              key={label}
              label={label}
              isSelected={isOn}
              isFlat
              onPress={() => {
                if (!keepsOpen && isOn === undefined) {
                  onClose();
                }
                onPress();
              }}
            >
              <View style={styles.item}>
                <Text style={[styles.text, { color: ui.text }]}>
                  {t(label)}
                </Text>
                {isOn !== undefined && (
                  // (a switch, as on the website; the words are for the eye
                  // that can't tell the colours apart)
                  <View style={styles.state}>
                    <Text style={[styles.text, { color: ui.muted }]}>
                      {isOn ? "On" : "Off"}
                    </Text>
                    <View
                      style={[
                        styles.track,
                        { backgroundColor: isOn ? ui.accent : ui.border },
                      ]}
                    >
                      <View
                        style={[styles.knob, isOn ? styles.knobOn : null]}
                      />
                    </View>
                  </View>
                )}
              </View>
            </Button>
          ))}
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: "row" },
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: { width: 360, flexGrow: 0 },
  content: { padding: 16, gap: 8 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "600" },
  state: { flexDirection: "row", alignItems: "center", gap: 8 },
  track: { width: 40, height: 22, borderRadius: 11, justifyContent: "center" },
  knob: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginLeft: 3,
    backgroundColor: "#ffffff",
  },
  knobOn: { marginLeft: 21 },
  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    alignSelf: "stretch",
  },
  text: { fontSize: 16 },
});
