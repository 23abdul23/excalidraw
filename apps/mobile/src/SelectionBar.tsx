import { useContext, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { Button } from "./Button";
import { ColorSheet } from "./ColorSheet";
import { placeBar } from "./selection";
import { ThemeContext, toShown, useUI } from "./theme";

import type { SharedValue } from "react-native-reanimated";
import type { PagePosition } from "../modules/pen";
import type { SelectionMove } from "./render/drawSelection";
import type { SelectionBox } from "./selection";

/** The actions for the selected elements, beside them. */
export const SelectionBar = ({
  boxes,
  position,
  move,
  view,
  onDelete,
  hasPressure,
  onPressure,
  strokeColor,
  onStrokeColor,
}: {
  boxes: SharedValue<SelectionBox[]>;
  position: SharedValue<PagePosition>;
  move: SharedValue<SelectionMove | null>;
  view: { width: number; height: number };
  onDelete: () => void;
  /** of the selected strokes; null without strokes */
  hasPressure: boolean | null;
  onPressure: (hasPressure: boolean) => void;
  /** of the selected elements that have one: null if they differ, undefined
   * if none has one */
  strokeColor: string | null | undefined;
  onStrokeColor: (color: string) => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [isPicking, setIsPicking] = useState(false);
  const size = useSharedValue({ width: 0, height: 0 });
  // follows the page on the UI thread; hidden while the selection moves
  const style = useAnimatedStyle(() => {
    const { left, top } = placeBar(
      boxes.value,
      position.value,
      size.value,
      view,
    );
    return {
      opacity: move.value || !size.value.width ? 0 : 1,
      transform: [{ translateX: left }, { translateY: top }],
    };
  });
  return (
    <Animated.View
      style={[styles.bar, { backgroundColor: ui.bar }, style]}
      onLayout={({ nativeEvent: { layout } }) =>
        (size.value = { width: layout.width, height: layout.height })
      }
      accessibilityRole="toolbar"
      accessibilityLabel="Selection"
    >
      {hasPressure !== null && (
        <Button
          label="Pressure"
          isSelected={hasPressure}
          onPress={() => onPressure(!hasPressure)}
        />
      )}
      {strokeColor !== undefined && (
        <Button label="Stroke colour" onPress={() => setIsPicking(true)}>
          <View
            style={[
              styles.swatch,
              { borderColor: ui.text },
              strokeColor
                ? { backgroundColor: toShown(strokeColor, theme) }
                : styles.mixed,
            ]}
          />
        </Button>
      )}
      {isPicking && strokeColor !== undefined && (
        <ColorSheet
          title="Stroke colour"
          colorKey="strokeColor"
          color={strokeColor}
          onChange={onStrokeColor}
          onClose={() => setIsPicking(false)}
        />
      )}
      <Button label="Delete" onPress={onDelete} />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    top: 0,
    flexDirection: "row",
    gap: 8,
    padding: 8,
    borderRadius: 12,
    elevation: 4,
  },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 1 },
  // (several colours)
  mixed: { borderStyle: "dashed", borderWidth: 2 },
});
