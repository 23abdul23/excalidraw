import { normalizeInputColor } from "@excalidraw/common";
import { useContext, useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Button } from "./Button";
import { getPalette } from "./colors";
import { PinnedColors } from "./PinnedColors";
import { colorPins, togglePin } from "./pins";
import { setEyedropper } from "./eyedropper";
import { ThemeContext, toShown, useUI } from "./theme";

import type { ColorKey } from "./colors";

/**
 * The website's whole palette for strokes or backgrounds, and a field for any
 * colour (hex, or a CSS colour name), in a sheet at the bottom of the screen.
 */
export const ColorSheet = ({
  title,
  colorKey,
  color,
  onChange,
  onClose,
}: {
  title: string;
  colorKey: ColorKey;
  /** the current one; null if the selection has several */
  color: string | null;
  onChange: (color: string) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [typed, setTyped] = useState(color ?? "");
  const typedColor = normalizeInputColor(typed);
  const { pins, set: setPins } = colorPins.usePins();
  const choose = (chosen: string) => {
    onChange(chosen);
    onClose();
  };
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.sheet, { backgroundColor: ui.bar }]}>
        <Text style={[styles.title, { color: ui.text }]}>{title}</Text>
        <PinnedColors color={color} onChoose={choose} />
        <Text style={{ color: ui.muted }}>
          Long press a colour to pin it, drag a pin to move it
        </Text>
        <View style={styles.palette} accessibilityRole="radiogroup">
          {getPalette(colorKey).map(({ name, colors }) => (
            <View key={name} style={styles.column}>
              {colors.map((each, i) => (
                <Button
                  key={each}
                  label={colors.length > 1 ? `${name} ${i + 1}` : name}
                  isSelected={each === color}
                  onPress={() => choose(each)}
                  onLongPress={() => setPins(togglePin(pins, each))}
                >
                  <View
                    style={[
                      styles.swatch,
                      { borderColor: ui.muted },
                      each === "transparent"
                        ? styles.transparent
                        : { backgroundColor: toShown(each, theme) },
                    ]}
                  />
                </Button>
              ))}
            </View>
          ))}
        </View>
        <View style={styles.row}>
          <View
            style={[
              styles.swatch,
              { borderColor: ui.muted },
              typedColor && typedColor !== "transparent"
                ? { backgroundColor: toShown(typedColor, theme) }
                : styles.transparent,
            ]}
          />
          <TextInput
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={() => typedColor && choose(typedColor)}
            placeholder="#1e1e1e"
            placeholderTextColor={ui.muted}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Colour code"
            style={[styles.input, { color: ui.text, borderColor: ui.muted }]}
          />
          <Button
            label="Pick from the page"
            onPress={() => {
              onClose();
              setEyedropper({ key: colorKey, onPick: onChange });
            }}
          />
          <Button
            label="Use"
            isDisabled={!typedColor}
            onPress={() => typedColor && choose(typedColor)}
            onLongPress={() =>
              typedColor && setPins(togglePin(pins, typedColor))
            }
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "#00000040" },
  sheet: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 16,
    gap: 12,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    alignItems: "center",
  },
  title: { fontSize: 18, fontWeight: "600" },
  palette: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  column: { gap: 4 },
  swatch: { width: 28, height: 28, borderRadius: 6, borderWidth: 1 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  // (no colour: a dashed red edge)
  transparent: {
    borderColor: "#e03131",
    borderStyle: "dashed",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: {
    width: 160,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
});

/** A button with a colour that opens the sheet for it. */
export const ColorButton = ({
  title,
  colorKey,
  color,
  isSelected,
  onChange,
}: {
  title: string;
  colorKey: ColorKey;
  /** null if there are several */
  color: string | null;
  isSelected?: boolean;
  onChange: (color: string) => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        label={title}
        isSelected={isSelected}
        onPress={() => setIsOpen(true)}
      >
        <View
          style={[
            styles.dot,
            { borderColor: ui.text },
            color && color !== "transparent"
              ? { backgroundColor: toShown(color, theme) }
              : styles.transparent,
          ]}
        />
      </Button>
      {isOpen && (
        <ColorSheet
          title={title}
          colorKey={colorKey}
          color={color}
          onChange={onChange}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};
