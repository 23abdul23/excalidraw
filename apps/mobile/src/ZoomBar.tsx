import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAnimatedReaction } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Button } from "./Button";
import { FLOATING } from "./floating";
import { Icon } from "./icons";
import { useUI } from "./theme";

import type { SharedValue } from "react-native-reanimated";
import type { PagePosition } from "../modules/pen";

/** Zoom out, the zoom (a tap goes back to 100%), zoom in, and fit. */
export const ZoomBar = ({
  position,
  hasSelection,
  onZoom,
  onReset,
  onFit,
}: {
  position: SharedValue<PagePosition>;
  hasSelection: boolean;
  onZoom: (direction: 1 | -1) => void;
  onReset: () => void;
  onFit: () => void;
}) => {
  const ui = useUI();
  const [percent, setPercent] = useState(100);
  // JavaScript hears of it only when the number changes, never from the pen
  useAnimatedReaction(
    () => Math.round(position.value.scale * 100),
    (now, before) => {
      if (now !== before) {
        scheduleOnRN(setPercent, now);
      }
    },
  );
  return (
    <View
      style={[styles.bar, { backgroundColor: ui.bar, borderColor: ui.border }]}
      accessibilityRole="toolbar"
      accessibilityLabel="Zoom"
    >
      <Button label="Zoom out" isFlat onPress={() => onZoom(-1)}>
        <Glyph text="−" />
      </Button>
      <Button
        label={`Zoom ${percent}%, reset to 100%`}
        isFlat
        onPress={onReset}
      >
        <Glyph text={`${percent}%`} />
      </Button>
      <Button label="Zoom in" isFlat onPress={() => onZoom(1)}>
        <Glyph text="+" />
      </Button>
      <Button
        label={hasSelection ? "Fit selection" : "Fit all"}
        isFlat
        onPress={onFit}
      >
        <Icon name="fit" />
      </Button>
    </View>
  );
};

const Glyph = ({ text }: { text: string }) => {
  const ui = useUI();
  return <Text style={[styles.text, { color: ui.text }]}>{text}</Text>;
};

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 16,
    bottom: 16,
    flexDirection: "row",
    gap: 4,
    padding: 4,
    ...FLOATING,
  },
  // (the width of "1000%", so that the bar keeps its size)
  text: { fontSize: 16, minWidth: 52, textAlign: "center" },
});
