import { getFontString } from "@excalidraw/common";
import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Canvas, Picture, Skia } from "react-native-skia";

import { Button } from "./Button";
import { Sheet, SheetTitle } from "./HelpSheet";
import { fontPins, movePin, togglePin } from "./pins";
import { drawLineEndingAt } from "./render/text";
import {
  FONT_SIZE_OPTIONS,
  FONTS,
  getFontName,
  TEXT_ALIGN_OPTIONS,
  VERTICAL_ALIGN_OPTIONS,
} from "./textStyle";
import { useUI } from "./theme";

import type { TextChange, TextStyle } from "./textStyle";

const PREVIEW_WIDTH = 160;

/** where a font goes: its pin's place, the unpinned after */
const rank = (pins: readonly string[], value: number) => {
  const at = pins.indexOf(String(value));
  return at < 0
    ? pins.length + FONTS.findIndex((font) => font.value === value)
    : at;
};
const PREVIEW_HEIGHT = 32;

/** a font's name drawn in it, by the page's own text renderer */
const FontPreview = ({
  fontFamily,
  color,
}: {
  fontFamily: number;
  color: string;
}) => {
  const picture = useMemo(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(
      Skia.XYWHRect(0, 0, PREVIEW_WIDTH, PREVIEW_HEIGHT),
    );
    const name = getFontName(fontFamily);
    const font = getFontString({ fontSize: 20, fontFamily });
    // (ending at the right, so drawn from where it fits)
    drawLineEndingAt(canvas, name, font, color, PREVIEW_WIDTH - 8, 23);
    return recorder.finishRecordingAsPicture();
  }, [fontFamily, color]);
  return (
    <Canvas style={styles.preview} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
};

/**
 * X02-X05: a "Text" button that opens a sheet with the font (each drawn in
 * itself), the size (the website's four, bigger and smaller), and the
 * alignments, for what is selected.
 */
export const TextButton = ({
  style,
  onChange,
}: {
  style: TextStyle;
  onChange: (change: TextChange) => void;
}) => {
  const ui = useUI();
  const [isOpen, setIsOpen] = useState(false);
  const { fontFamily } = style;
  // S03: the pinned ones first, in their order; a long press pins or unpins
  const { pins, set: setPins } = fontPins.usePins();
  const fonts = [...FONTS].sort(
    (a, b) => rank(pins, a.value) - rank(pins, b.value),
  );
  const isOther =
    fontFamily !== null && !FONTS.some(({ value }) => value === fontFamily);
  const row = <T extends string | number>(
    title: string,
    options: readonly { value: T; label: string }[],
    value: T | null,
    change: (value: T) => TextChange,
  ) => (
    <>
      <SheetTitle>{title}</SheetTitle>
      <View style={styles.options} accessibilityRole="radiogroup">
        {options.map((option) => (
          <Button
            key={option.value}
            label={option.label}
            isSelected={option.value === value}
            onPress={() => onChange(change(option.value))}
          />
        ))}
      </View>
    </>
  );
  return (
    <>
      <Button label="Text" onPress={() => setIsOpen(true)} />
      {isOpen && (
        <Sheet onClose={() => setIsOpen(false)}>
          <SheetTitle>Font family</SheetTitle>
          {isOther && (
            // X03: a font the app hasn't, such as a Google font, keeps its
            // name; it is drawn with Nunito
            <Text style={[styles.note, { color: ui.muted }]}>
              {getFontName(fontFamily)}: not on this device, shown in Nunito
            </Text>
          )}
          <View style={styles.options} accessibilityRole="radiogroup">
            {fonts.map(({ value, label }) => {
              const pin = String(value);
              const at = pins.indexOf(pin);
              return (
                <View
                  key={value}
                  accessibilityActions={
                    at < 0
                      ? [{ name: "pin", label: "Pin" }]
                      : [
                          { name: "unpin", label: "Unpin" },
                          { name: "moveLeft", label: "Move left" },
                          { name: "moveRight", label: "Move right" },
                        ]
                  }
                  onAccessibilityAction={({ nativeEvent: { actionName } }) =>
                    setPins(
                      actionName === "pin" || actionName === "unpin"
                        ? togglePin(pins, pin)
                        : movePin(
                            pins,
                            at,
                            at + (actionName === "moveLeft" ? -1 : 1),
                          ),
                    )
                  }
                >
                  <Button
                    label={at < 0 ? label : `Pinned ${label}`}
                    isSelected={value === fontFamily}
                    onPress={() => onChange({ fontFamily: value })}
                    onLongPress={() => setPins(togglePin(pins, pin))}
                  >
                    <FontPreview fontFamily={value} color={ui.text} />
                    {at >= 0 && (
                      <Text style={[styles.pinned, { color: ui.muted }]}>
                        Pinned
                      </Text>
                    )}
                  </Button>
                </View>
              );
            })}
          </View>
          {row("Font size", FONT_SIZE_OPTIONS, style.fontSize, (fontSize) => ({
            fontSize,
          }))}
          <View style={styles.options}>
            <Button
              label="Smaller"
              onPress={() => onChange({ fontSizeStep: -1 })}
            />
            <Text style={[styles.size, { color: ui.text }]}>
              {style.fontSize ?? "-"}
            </Text>
            <Button
              label="Bigger"
              onPress={() => onChange({ fontSizeStep: 1 })}
            />
          </View>
          {row(
            "Text align",
            TEXT_ALIGN_OPTIONS,
            style.textAlign,
            (textAlign) => ({ textAlign }),
          )}
          {style.verticalAlign !== undefined &&
            row(
              "Vertical align",
              VERTICAL_ALIGN_OPTIONS,
              style.verticalAlign,
              (verticalAlign) => ({ verticalAlign }),
            )}
        </Sheet>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  preview: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT },
  note: { fontSize: 14 },
  pinned: { fontSize: 12, textAlign: "center" },
  size: { fontSize: 18, minWidth: 40, textAlign: "center" },
});
