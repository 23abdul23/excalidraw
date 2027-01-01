import { useRef, useState } from "react";
import { PanResponder, StyleSheet, View } from "react-native";

import { getNearestEdge, isVertical, turnEdge } from "./bars";
import { Button } from "./Button";
import { watchForPen } from "./penActivity";

import type { ReactNode } from "react";
import type { LayoutRectangle } from "react-native";
import type { Edge } from "./bars";

/**
 * SD13: a bar along an edge of the page, with a Move handle (dragged, it
 * snaps to the nearest edge where it is let go) and a Turn button (to the
 * nearest edge across). Both always show, faintly: a tablet has no hover.
 * A palm (a drag while the pen writes) moves nothing.
 */
export const MovableBar = ({
  edge,
  page,
  onMove,
  children,
}: {
  edge: Edge;
  /** the page's size, which the bar is over */
  page: { width: number; height: number };
  onMove: (edge: Edge) => void;
  children: ReactNode;
}) => {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const layout = useRef<LayoutRectangle | null>(null);
  const latest = useRef({ page, onMove });
  latest.current = { page, onMove };
  const getMiddle = (dx = 0, dy = 0) => {
    const { x, y, width, height } = layout.current ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    };
    return { x: x + width / 2 + dx, y: y + height / 2 + dy };
  };
  const isPalm = useRef<() => boolean>(() => false);
  const [handlers] = useState(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          isPalm.current = watchForPen();
        },
        onPanResponderMove: (_, { dx, dy }) =>
          setOffset(isPalm.current() ? { x: 0, y: 0 } : { x: dx, y: dy }),
        onPanResponderRelease: (_, { dx, dy }) => {
          setOffset({ x: 0, y: 0 });
          if (!isPalm.current()) {
            const { x, y } = getMiddle(dx, dy);
            const { width, height } = latest.current.page;
            latest.current.onMove(getNearestEdge(x, y, width, height));
          }
        },
        onPanResponderTerminate: () => setOffset({ x: 0, y: 0 }),
      }).panHandlers,
  );
  const vertical = isVertical(edge);
  return (
    <View
      style={[
        styles.bar,
        styles[edge],
        vertical ? styles.vertical : styles.horizontal,
        { transform: [{ translateX: offset.x }, { translateY: offset.y }] },
      ]}
      onLayout={({ nativeEvent }) => (layout.current = nativeEvent.layout)}
    >
      <View style={[styles.handles, vertical && styles.handlesAcross]}>
        <View
          {...handlers}
          style={styles.handle}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Move bar"
          accessibilityActions={EDGE_ACTIONS}
          onAccessibilityAction={({ nativeEvent }) =>
            onMove(nativeEvent.actionName as Edge)
          }
        >
          <View style={[styles.grip, vertical && styles.gripAcross]} />
        </View>
        <Button
          label="Turn bar"
          onPress={() => {
            const { x, y } = getMiddle();
            onMove(turnEdge(edge, x, y, page.width, page.height));
          }}
        />
      </View>
      {children}
    </View>
  );
};

/** (a screen reader moves it by name) */
const EDGE_ACTIONS = (["top", "bottom", "left", "right"] as const).map(
  (name) => ({ name, label: `Move to the ${name}` }),
);

const styles = StyleSheet.create({
  bar: { position: "absolute" },
  horizontal: { left: 0, right: 0, flexDirection: "row" },
  // (below the bars that float over the top of the page)
  vertical: { top: 72, bottom: 0, flexDirection: "column", maxWidth: 120 },
  top: { top: 72 },
  bottom: { bottom: 0 },
  left: { left: 0 },
  right: { right: 0 },
  handles: { opacity: 0.6, justifyContent: "center", gap: 4, padding: 4 },
  handlesAcross: { flexDirection: "row" },
  handle: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  grip: { width: 6, height: 28, borderRadius: 3, backgroundColor: "#888" },
  gripAcross: { width: 28, height: 6 },
});
