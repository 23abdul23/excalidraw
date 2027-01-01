// R05 and R06: the knobs of a line or arrow being edited, and the one being
// dragged (on the UI thread, JS stays idle).
import { PaintStyle, Skia } from "react-native-skia";

import { HANDLE_SIZE } from "../selection";

import { SELECTION_COLOR } from "./drawSelection";

import type { SkCanvas } from "react-native-skia";

/** on the page, x and y of each */
export type LineKnobs = {
  /** the points shown, and their indices among the line's points */
  points: number[];
  indices: number[];
  /** the middle of each segment: segment i ends at point i + 1 */
  mids: number[];
  /** an elbow arrow: a middle moves its segment */
  isElbow: boolean;
};

/** a point (its index) or a segment's middle (its segment) dragged */
export type LineDrag = {
  kind: "point" | "mid";
  index: number;
  x: number;
  y: number;
  isMoved: boolean;
};

/** The point or middle at a page point (24 dp targets), points first. */
export const getLineKnobAt = (
  knobs: LineKnobs | null,
  x: number,
  y: number,
  scale: number,
): Pick<LineDrag, "kind" | "index"> | null => {
  "worklet";
  if (!knobs) {
    return null;
  }
  const reach = (1.2 * HANDLE_SIZE) / scale;
  for (let i = 0; i < knobs.points.length; i += 2) {
    if (Math.hypot(x - knobs.points[i], y - knobs.points[i + 1]) <= reach) {
      return { kind: "point", index: knobs.indices[i / 2] };
    }
  }
  for (let i = 0; i < knobs.mids.length; i += 2) {
    if (Math.hypot(x - knobs.mids[i], y - knobs.mids[i + 1]) <= reach) {
      return { kind: "mid", index: i / 2 + 1 };
    }
  }
  return null;
};

export const drawLineKnobs = (
  canvas: SkCanvas,
  knobs: LineKnobs | null,
  drag: LineDrag | null,
  scale: number,
) => {
  "worklet";
  if (!knobs) {
    return;
  }
  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);
  stroke.setColor(Skia.Color(SELECTION_COLOR));
  stroke.setStrokeWidth(1.5 / scale);
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(Skia.Color("white"));
  const radius = (0.4 * HANDLE_SIZE) / scale;
  for (let i = 0; i < knobs.points.length; i += 2) {
    const isDragged =
      drag?.kind === "point" && drag.index === knobs.indices[i / 2];
    const x = isDragged ? drag.x : knobs.points[i];
    const y = isDragged ? drag.y : knobs.points[i + 1];
    canvas.drawCircle(x, y, radius, fill);
    canvas.drawCircle(x, y, radius, stroke);
  }
  // the middles: smaller, faint
  const mid = Skia.Paint();
  mid.setAntiAlias(true);
  mid.setColor(Skia.Color(SELECTION_COLOR));
  mid.setAlphaf(0.5);
  for (let i = 0; i < knobs.mids.length; i += 2) {
    const isDragged = drag?.kind === "mid" && drag.index === i / 2 + 1;
    canvas.drawCircle(
      isDragged ? drag.x : knobs.mids[i],
      isDragged ? drag.y : knobs.mids[i + 1],
      radius * 0.7,
      mid,
    );
  }
};
