import { StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "./Button";
import { t } from "./i18n";
import { useUI } from "./theme";

import type { StatKey, Stats } from "./stats";

const FIELDS: { key: StatKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "width", label: "Width" },
  { key: "height", label: "Height" },
  { key: "angle", label: "Angle" },
  { key: "fontSize", label: "Font size" },
];

/** V07: the selection's numbers, at the side of the page; each can be typed. */
export const StatsPanel = ({
  stats,
  elementCount,
  onChange,
  onClose,
}: {
  /** null if nothing is selected */
  stats: Stats | null;
  /** selected, or in the note if nothing is */
  elementCount: number;
  onChange: (key: StatKey, value: number) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  return (
    <View
      style={[styles.panel, { backgroundColor: ui.bar }]}
      accessibilityLabel="Stats"
    >
      <Text style={[styles.title, { color: ui.text }]}>{t("Stats")}</Text>
      <Text style={[styles.text, { color: ui.muted }]}>
        {elementCount === 1 ? "1 element" : `${elementCount} elements`}
        {stats ? " selected" : " in the note"}
      </Text>
      {stats
        ? FIELDS.flatMap(({ key, label }) => {
            const value = stats[key];
            return value === null
              ? []
              : [
                  <View key={key} style={styles.row}>
                    <Text style={[styles.text, { color: ui.text }]}>
                      {label}
                    </Text>
                    <TextInput
                      // (shows the new value once it changes)
                      key={`${key}:${value}`}
                      defaultValue={String(value)}
                      keyboardType="numeric"
                      selectTextOnFocus
                      accessibilityLabel={label}
                      onEndEditing={({ nativeEvent: { text } }) => {
                        const typed = Number(text.replace(",", "."));
                        if (text.trim() && typed !== value) {
                          onChange(key, typed);
                        }
                      }}
                      style={[
                        styles.input,
                        { color: ui.text, borderColor: ui.muted },
                      ]}
                    />
                  </View>,
                ];
          })
        : null}
      <Button label="Close stats" onPress={onClose} />
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    top: 8,
    left: 8,
    width: 220,
    padding: 12,
    gap: 8,
    borderRadius: 12,
    elevation: 6,
  },
  title: { fontSize: 18, fontWeight: "600" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  text: { fontSize: 16 },
  input: {
    width: 100,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 16,
  },
});
