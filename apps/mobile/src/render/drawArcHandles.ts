// O11: the knobs on a wedge's two sides, and the side being dragged.
import { PaintStyle, Skia } from "react-native-skia";

import { HANDLE_SIZE } from "../selection";

import { SELECTION_COLOR } from "./drawSelection";

import type { SkCanvas } from "react-native-skia";

/** a wedge's sides where they meet its outline, and its centre */
export type ArcHandles = {
  start: { x: number; y: number };
  end: { x: number; y: number };
  center: { x: number; y: number };
};

/** the side of a wedge being dragged, to a point of the page */
export type ArcDrag = { side: "start" | "end"; x: number; y: number };

/** Which knob is at a point (touch-sized), if any. */
export const getArcHandleAt = (
  handles: ArcHandles | null,
  x: number,
  y: number,
  scale: number,
): ArcDrag["side"] | null => {
  "worklet";
  if (!handles) {
    return null;
  }
  const reach = HANDLE_SIZE / scale;
  const near = ({ x: hx, y: hy }: { x: number; y: number }) =>
    Math.hypot(x - hx, y - hy) <= reach;
  return near(handles.start) ? "start" : near(handles.end) ? "end" : null;
};

export const drawArcHandles = (
  canvas: SkCanvas,
  handles: ArcHandles | null,
  drag: ArcDrag | null,
  scale: number,
) => {
  "worklet";
  if (!handles) {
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
  const radius = (0.35 * HANDLE_SIZE) / scale;
  for (const side of ["start", "end"] as const) {
    const at = drag?.side === side ? drag : handles[side];
    canvas.drawLine(handles.center.x, handles.center.y, at.x, at.y, paint);
    canvas.drawCircle(at.x, at.y, radius, fill);
    canvas.drawCircle(at.x, at.y, radius, paint);
  }
};
