import { useContext, useRef, useState } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";

import { Button } from "./Button";
import { watchForPen } from "./penActivity";
import { colorPins, movePin, togglePin } from "./pins";
import { ThemeContext, toShown, useUI } from "./theme";

/** how far a pin moves sideways before it is dragged, not pressed */
const DRAG_SLOP = 12;
const GAP = 4;

/** One pin: a tap chooses it, a long press unpins it, a drag moves it. */
const Pin = ({
  color,
  index,
  isSelected,
  onChoose,
}: {
  color: string;
  index: number;
  isSelected: boolean;
  onChoose: (color: string) => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const { pins, set: setPins } = colorPins.usePins();
  // the latest pins and place through a drag
  const latest = useRef({ pins, index, setPins });
  latest.current = { pins, index, setPins };
  const width = useRef(48);
  const [dx] = useState(() => new Animated.Value(0));
  const [handlers] = useState(() => {
    let isPalm = () => false;
    const end = (moved: number) => {
      dx.setValue(0);
      const { pins, index, setPins } = latest.current;
      const to = index + Math.round(moved / (width.current + GAP));
      if (!isPalm() && to !== index) {
        setPins(movePin(pins, index, to));
      }
    };
    return PanResponder.create({
      // (taken from the button, which then isn't pressed)
      onMoveShouldSetPanResponderCapture: (_, { dx: x, dy }) =>
        Math.abs(x) > DRAG_SLOP && Math.abs(x) > Math.abs(dy),
      onPanResponderGrant: () => {
        isPalm = watchForPen();
      },
      onPanResponderMove: (_, { dx: x }) => dx.setValue(x),
      onPanResponderRelease: (_, { dx: x }) => end(x),
      onPanResponderTerminate: () => end(0),
    }).panHandlers;
  });
  const move = (by: number) => setPins(movePin(pins, index, index + by));
  return (
    <Animated.View
      {...handlers}
      onLayout={({ nativeEvent }) => (width.current = nativeEvent.layout.width)}
      style={{ transform: [{ translateX: dx }] }}
      accessibilityActions={[
        { name: "moveLeft", label: "Move left" },
        { name: "moveRight", label: "Move right" },
        { name: "unpin", label: "Unpin" },
      ]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) =>
        actionName === "unpin"
          ? setPins(togglePin(pins, color))
          : move(actionName === "moveLeft" ? -1 : 1)
      }
    >
      <Button
        label={`Pinned ${color}`}
        isSelected={isSelected}
        onPress={() => onChoose(color)}
        onLongPress={() => setPins(togglePin(pins, color))}
      >
        <View
          style={[
            styles.swatch,
            { borderColor: ui.muted },
            color === "transparent"
              ? styles.transparent
              : { backgroundColor: toShown(color, theme) },
          ]}
        />
      </Button>
    </Animated.View>
  );
};

/** S03: the pinned colours in a row; nothing if there are none. */
export const PinnedColors = ({
  color,
  onChoose,
}: {
  /** the current one */
  color: string | null;
  onChoose: (color: string) => void;
}) => {
  const { pins } = colorPins.usePins();
  if (!pins.length) {
    return null;
  }
  return (
    <View style={styles.row} accessibilityLabel="Pinned colours">
      {pins.map((each, i) => (
        <Pin
          key={each}
          color={each}
          index={i}
          isSelected={each === color}
          onChoose={onChoose}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: GAP },
  swatch: { width: 24, height: 24, borderRadius: 6, borderWidth: 1 },
  // (no colour: a dashed red edge, as in the colour sheet)
  transparent: { borderColor: "#e03131", borderStyle: "dashed" },
});
