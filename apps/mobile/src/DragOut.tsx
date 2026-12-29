import { useRef, useState } from "react";
import { PanResponder, View } from "react-native";

import { watchForPen } from "./penActivity";

import type { ReactNode } from "react";

/** a drag out of the toolbar: where it is, in window coordinates (dp) */
export type DragPhase = "start" | "move" | "drop" | "cancel";

/** how far the pen or finger moves down before the button is dragged out */
const DRAG_SLOP = 12;

/**
 * Lets the pen or a finger drag its button down out of the toolbar; a tap
 * still presses the button. A palm (a drag while the pen writes) drops nothing.
 */
export const DragOut = ({
  onDrag,
  children,
}: {
  onDrag: (phase: DragPhase, x: number, y: number) => void;
  children: ReactNode;
}) => {
  // the same handlers through the drag, calling the latest `onDrag`
  const latest = useRef(onDrag);
  latest.current = onDrag;
  const isPalm = useRef<() => boolean>(() => false);
  const [handlers] = useState(
    () =>
      PanResponder.create({
        // (taken from the button, which then isn't pressed)
        onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
          dy > DRAG_SLOP && dy > Math.abs(dx),
        onPanResponderGrant: ({ nativeEvent }) => {
          isPalm.current = watchForPen();
          latest.current("start", nativeEvent.pageX, nativeEvent.pageY);
        },
        onPanResponderMove: ({ nativeEvent }) =>
          latest.current("move", nativeEvent.pageX, nativeEvent.pageY),
        onPanResponderRelease: ({ nativeEvent }) =>
          isPalm.current()
            ? latest.current("cancel", 0, 0)
            : latest.current("drop", nativeEvent.pageX, nativeEvent.pageY),
        onPanResponderTerminate: () => latest.current("cancel", 0, 0),
      }).panHandlers,
  );
  return <View {...handlers}>{children}</View>;
};
