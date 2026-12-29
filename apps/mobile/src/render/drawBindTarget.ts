// R01: the shape an arrow's end will bind to, highlighted on the UI thread
// while the pen draws the arrow (JS stays idle).
import { PaintStyle, Skia } from "react-native-skia";

import { SELECTION_COLOR } from "./drawSelection";

import type { SkCanvas } from "react-native-skia";

/** a shape an arrow can bind to, unturned around its centre */
export type BindTarget = {
  kind: "rectangle" | "diamond" | "ellipse";
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
};

/**
 * The smallest shape whose outline is within `distance` (page units) of a
 * point or that has the point inside, as the engine's binding picks it
 * (approximately: the outline grown by `distance`).
 */
export const getBindTargetAt = (
  targets: readonly BindTarget[],
  px: number,
  py: number,
  distance: number,
): BindTarget | null => {
  "worklet";
  let found: BindTarget | null = null;
  for (const target of targets) {
    const { x, y, width, height, angle, kind } = target;
    const cx = x + width / 2;
    const cy = y + height / 2;
    // the point, unturned
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const dx = Math.abs((px - cx) * cos - (py - cy) * sin);
    const dy = Math.abs((px - cx) * sin + (py - cy) * cos);
    const a = width / 2 + distance;
    const b = height / 2 + distance;
    const isNear =
      kind === "ellipse"
        ? (dx / a) ** 2 + (dy / b) ** 2 <= 1
        : kind === "diamond"
        ? dx / a + dy / b <= 1
        : dx <= a && dy <= b;
    if (isNear && (!found || width * height < found.width * found.height)) {
      found = target;
    }
  }
  return found;
};

/** Outlines the target, thick, in the selection colour. */
export const drawBindTarget = (
  canvas: SkCanvas,
  target: BindTarget | null,
  scale: number,
) => {
  "worklet";
  if (!target) {
    return;
  }
  const { x, y, width, height, angle, kind } = target;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(4 / scale);
  paint.setColor(Skia.Color(SELECTION_COLOR));
  paint.setAlphaf(0.6);
  canvas.save();
  canvas.rotate((angle * 180) / Math.PI, x + width / 2, y + height / 2);
  const rect = Skia.XYWHRect(x, y, width, height);
  if (kind === "ellipse") {
    canvas.drawOval(rect, paint);
  } else if (kind === "diamond") {
    const path = Skia.PathBuilder.Make()
      .moveTo(x + width / 2, y)
      .lineTo(x + width, y + height / 2)
      .lineTo(x + width / 2, y + height)
      .lineTo(x, y + height / 2)
      .close();
    canvas.drawPath(path.detach(), paint);
  } else {
    canvas.drawRect(rect, paint);
  }
  canvas.restore();
};
