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
                {property.options.length ? (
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
                ) : (
                  <Slider
                    label={property.label}
                    value={value as number | null}
                    onChange={(next) => onChange(property, next)}
                  />
                )}
              </View>
            ))}
          </View>
        </Modal>
      )}
    </>
  );
};

/** what the slider steps by, as on the website */
const STEP = 10;
const THUMB = 36;

/**
 * A slider from 0 to 100 with a large thumb: the pen or a finger moves it
 * anywhere on the track; the value is set when it lifts (one undo step).
 */
const Slider = ({
  label,
  value,
  onChange,
}: {
  label: string;
  /** null if several are chosen */
  value: number | null;
  onChange: (value: number) => void;
}) => {
  const ui = useUI();
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState<number | null>(value);
  const toValue = (x: number) =>
    Math.round(
      (Math.min(1, Math.max(0, (x - THUMB / 2) / Math.max(1, width - THUMB))) *
        100) /
        STEP,
    ) * STEP;
  const set = (next: number) => {
    setShown(next);
    onChange(next);
  };
  const at = ((shown ?? 100) / 100) * Math.max(0, width - THUMB);
  return (
    <View style={styles.sliderRow}>
      <View
        style={styles.track}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={({ nativeEvent }) =>
          setShown(toValue(nativeEvent.locationX))
        }
        onResponderMove={({ nativeEvent }) =>
          setShown(toValue(nativeEvent.locationX))
        }
        onResponderRelease={({ nativeEvent }) =>
          set(toValue(nativeEvent.locationX))
        }
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: shown ?? undefined }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          set(
            Math.min(
              100,
              Math.max(
                0,
                (shown ?? 100) +
                  (nativeEvent.actionName === "increment" ? STEP : -STEP),
              ),
            ),
          )
        }
      >
        <View
          pointerEvents="none"
          style={[styles.line, { backgroundColor: ui.muted }]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: at,
              backgroundColor: ui.selected,
              borderColor: ui.selectedBorder,
            },
          ]}
        />
      </View>
      <Text style={[styles.value, { color: ui.text }]}>
        {shown === null ? "–" : shown}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 16,
    gap: 8,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    alignItems: "center",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { width: 120, fontSize: 16 },
  options: { flexDirection: "row", gap: 4 },
  sliderRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  // (as wide as three choices, and tall enough for a finger)
  track: { width: 300, height: 48, justifyContent: "center" },
  line: { height: 4, borderRadius: 2, marginHorizontal: THUMB / 2 },
  thumb: {
    position: "absolute",
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    borderWidth: 2,
  },
  value: { width: 40, fontSize: 16 },
});
