// R07: the four "+" knobs around a selected flowchart shape, and the shape
// being dragged out of one (on the UI thread, JS stays idle).
import { PaintStyle, Skia } from "react-native-skia";

import { HANDLE_SIZE } from "../selection";

import { SELECTION_COLOR } from "./drawSelection";

import type { SkCanvas } from "react-native-skia";

export type FlowDirection = "up" | "right" | "down" | "left";

/** the selected shape's box, in page units */
export type FlowBox = { x: number; y: number; width: number; height: number };

/** a knob dragged to a point of the page; `isMoved` once past a tap */
export type FlowDrag = {
  direction: FlowDirection;
  x: number;
  y: number;
  isMoved: boolean;
};

const DIRECTIONS: FlowDirection[] = ["up", "right", "down", "left"];

/** where a knob is: out from the middle of a side, beyond the rotation
 * handle's reach (42 dp above the top, see `getHandles`) */
const getKnob = (box: FlowBox, direction: FlowDirection, scale: number) => {
  "worklet";
  const gap = 84 / scale;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return direction === "up"
    ? { x: cx, y: box.y - gap }
    : direction === "down"
    ? { x: cx, y: box.y + box.height + gap }
    : direction === "left"
    ? { x: box.x - gap, y: cy }
    : { x: box.x + box.width + gap, y: cy };
};

/** Which knob is at a point (touch-sized), if any. */
export const getFlowKnobAt = (
  box: FlowBox | null,
  x: number,
  y: number,
  scale: number,
): FlowDirection | null => {
  "worklet";
  if (!box) {
    return null;
  }
  for (const direction of DIRECTIONS) {
    const knob = getKnob(box, direction, scale);
    if (Math.hypot(x - knob.x, y - knob.y) <= HANDLE_SIZE / scale) {
      return direction;
    }
  }
  return null;
};

export const drawFlowKnobs = (
  canvas: SkCanvas,
  box: FlowBox | null,
  drag: FlowDrag | null,
  scale: number,
) => {
  "worklet";
  if (!box) {
    return;
  }
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setColor(Skia.Color(SELECTION_COLOR));
  paint.setStrokeWidth(1.5 / scale);
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(Skia.Color("white"));
  const radius = (0.45 * HANDLE_SIZE) / scale;
  const arm = radius / 2;
  for (const direction of DIRECTIONS) {
    const { x, y } = getKnob(box, direction, scale);
    canvas.drawCircle(x, y, radius, fill);
    canvas.drawCircle(x, y, radius, paint);
    canvas.drawLine(x - arm, y, x + arm, y, paint);
    canvas.drawLine(x, y - arm, x, y + arm, paint);
  }
  // where the new shape goes
  if (drag?.isMoved) {
    const { width, height } = box;
    canvas.drawRect(
      Skia.XYWHRect(drag.x - width / 2, drag.y - height / 2, width, height),
      paint,
    );
  }
};
