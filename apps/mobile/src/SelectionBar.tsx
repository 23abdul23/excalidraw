import { StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { Button } from "./Button";
import { ColorButton } from "./ColorSheet";
import { StyleButton } from "./StylePanel";
import { ShapeSwitch } from "./ShapeSwitch";
import { FLOATING } from "./floating";
import { Icon } from "./icons";
import { placeBar } from "./selection";
import { useUI } from "./theme";

import type { SharedValue } from "react-native-reanimated";
import type { PagePosition } from "../modules/pen";
import type { SelectionMove } from "./render/drawSelection";
import type { SelectionBox } from "./selection";
import type { ColorKey } from "./colors";
import type { ComponentProps, ReactNode } from "react";

/** The actions for the selected elements, beside them. */
export const SelectionBar = ({
  boxes,
  position,
  move,
  view,
  onDelete,
  hasPressure,
  onPressure,
  colors,
  onColor,
  getStyle,
  onStyle,
  onArrange,
  shapeSwitch,
  children,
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
  colors: Record<ColorKey, string | null | undefined>;
  onColor: (key: ColorKey, color: string) => void;
  getStyle: ComponentProps<typeof StyleButton>["getValue"];
  onStyle: ComponentProps<typeof StyleButton>["onChange"];
  /** opens the arrange commands */
  onArrange: () => void;
  /** null if the selection can't switch shape */
  shapeSwitch: ComponentProps<typeof ShapeSwitch> | null;
  /** more buttons, after Style */
  children?: ReactNode;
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
      style={[
        styles.bar,
        { backgroundColor: ui.bar, borderColor: ui.border },
        style,
      ]}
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
      {(["strokeColor", "backgroundColor"] as const).map(
        (key) =>
          colors[key] !== undefined && (
            <ColorButton
              key={key}
              title={key === "strokeColor" ? "Stroke colour" : "Background"}
              colorKey={key}
              color={colors[key]}
              onChange={(color) => onColor(key, color)}
            />
          ),
      )}
      <StyleButton getValue={getStyle} onChange={onStyle} />
      {children}
      {shapeSwitch && <ShapeSwitch {...shapeSwitch} />}
      <Button label="Arrange" isFlat onPress={onArrange}>
        <Icon name="arrange" />
      </Button>
      <Button label="Delete" isFlat onPress={onDelete}>
        <Icon name="trash" />
      </Button>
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
    ...FLOATING,
  },
});
