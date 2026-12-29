import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { Button } from "./Button";
import { placeBar } from "./selection";
import { useUI } from "./theme";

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
}: {
  boxes: SharedValue<SelectionBox[]>;
  position: SharedValue<PagePosition>;
  move: SharedValue<SelectionMove | null>;
  view: { width: number; height: number };
  onDelete: () => void;
  /** of the selected strokes; null without strokes */
  hasPressure: boolean | null;
  onPressure: (hasPressure: boolean) => void;
}) => {
  const ui = useUI();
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
});
