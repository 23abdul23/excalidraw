import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "./Button";
import { PROPERTIES } from "./properties";
import { useUI } from "./theme";

import type { Property } from "./properties";

type Value = Property["options"][number]["value"];

/**
 * A "Style" button that opens a sheet at the bottom of the screen with the
 * website's style options, each a row of choices, for what `getValue` gives
 * (undefined: the row isn't shown; null: several are chosen).
 */
export const StyleButton = ({
  getValue,
  onChange,
}: {
  getValue: (property: Property) => Value | null | undefined;
  onChange: (property: Property, value: Value) => void;
}) => {
  const ui = useUI();
  const [isOpen, setIsOpen] = useState(false);
  const shown = PROPERTIES.flatMap((property) => {
    const value = getValue(property);
    return value === undefined ? [] : [{ property, value }];
  });
  if (!shown.length) {
    return null;
  }
  return (
    <>
      <Button label="Style" onPress={() => setIsOpen(true)} />
      {isOpen && (
        <Modal
          transparent
          animationType="slide"
          onRequestClose={() => setIsOpen(false)}
        >
          <Pressable
            style={styles.backdrop}
            onPress={() => setIsOpen(false)}
            accessibilityLabel="Close"
          />
          <View style={[styles.sheet, { backgroundColor: ui.bar }]}>
            {shown.map(({ property, value }) => (
              <View key={property.key} style={styles.row}>
                <Text style={[styles.label, { color: ui.text }]}>
                  {property.label}
                </Text>
                <View style={styles.options} accessibilityRole="radiogroup">
                  {property.options.map((option) => (
                    <Button
                      key={option.value}
                      label={option.label}
                      isSelected={option.value === value}
                      onPress={() => onChange(property, option.value)}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        </Modal>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: {
    padding: 16,
    gap: 8,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    alignItems: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { width: 120, fontSize: 16 },
  options: { flexDirection: "row", gap: 4 },
});
