import { useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useDerivedValue } from "react-native-reanimated";
import {
  Canvas,
  createPicture,
  PaintStyle,
  Picture,
  Skia,
} from "react-native-skia";

import { getUnion } from "./bands";
import { getMapping, MAP_HEIGHT, MAP_WIDTH } from "./minimap";
import { watchForPen } from "./penActivity";
import { useUI } from "./theme";

import type { SharedValue } from "react-native-reanimated";
import type { PagePosition } from "../modules/pen";
import type { Bounds } from "./bands";
import type { PageItem } from "./pageCache";

/**
 * L04: the whole drawing, small, with the part on the screen outlined; a tap
 * or a drag on it shows that part. The outline follows the page on the UI
 * thread; the drawing is drawn again only when it changes.
 */
export const Minimap = ({
  items,
  around,
  position,
  view,
  paper,
  onShow,
}: {
  items: readonly PageItem[];
  /** what it shows at least, as the start page */
  around: Bounds;
  position: SharedValue<PagePosition>;
  view: { width: number; height: number };
  paper: string;
  /** shows this point of the page in the middle of the screen */
  onShow: (x: number, y: number) => void;
}) => {
  const ui = useUI();
  const bounds = items.reduce(
    (all, { bounds }) => getUnion(all, bounds),
    around,
  );
  const mapping = getMapping(bounds);
  const drawing = useMemo(
    () =>
      createPicture((canvas) => {
        canvas.drawColor(Skia.Color(paper));
        canvas.translate(mapping.x, mapping.y);
        canvas.scale(mapping.scale, mapping.scale);
        for (const { picture } of [...items].sort((a, b) =>
          a.index < b.index ? -1 : 1,
        )) {
          canvas.drawPicture(picture);
        }
      }),
    // (a new list after every change)
    [items, paper, mapping.x, mapping.y, mapping.scale],
  );
  const outline = useDerivedValue(() =>
    createPicture((canvas) => {
      const { x, y, scale } = position.value;
      const paint = Skia.Paint();
      paint.setStyle(PaintStyle.Stroke);
      paint.setStrokeWidth(2);
      paint.setColor(Skia.Color("#6965db"));
      canvas.drawRect(
        Skia.XYWHRect(
          mapping.x + (-x / scale) * mapping.scale,
          mapping.y + (-y / scale) * mapping.scale,
          (view.width / scale) * mapping.scale,
          (view.height / scale) * mapping.scale,
        ),
        paint,
      );
    }),
  );
  const isPalm = useRef<() => boolean>(() => false);
  const show = (x: number, y: number) => {
    if (!isPalm.current()) {
      onShow((x - mapping.x) / mapping.scale, (y - mapping.y) / mapping.scale);
    }
  };
  return (
    <View
      style={[styles.map, { borderColor: ui.muted }]}
      accessibilityLabel="Minimap: tap or drag to move the view"
      onStartShouldSetResponder={() => true}
      onResponderGrant={({ nativeEvent }) => {
        isPalm.current = watchForPen();
        show(nativeEvent.locationX, nativeEvent.locationY);
      }}
      onResponderMove={({ nativeEvent }) =>
        show(nativeEvent.locationX, nativeEvent.locationY)
      }
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Picture picture={drawing} />
        <Picture picture={outline} />
      </Canvas>
    </View>
  );
};

const styles = StyleSheet.create({
  map: {
    position: "absolute",
    right: 16,
    bottom: 88,
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    borderWidth: 1,
    borderRadius: 8,
    overflow: "hidden",
  },
});
