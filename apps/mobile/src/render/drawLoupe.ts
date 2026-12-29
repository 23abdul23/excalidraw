import { ClipOp, PaintStyle, Skia } from "react-native-skia";

import { drawPage } from "../pageCache";

import type { SkCanvas } from "react-native-skia";
import type { PagePosition } from "../../modules/pen";
import type { Layer } from "../pageCache";

/** of the magnifier, on screen (dp) */
export const LOUPE_RADIUS = 56;
const LOUPE_ZOOM = 3;
/** above the pen, so that the pen's tip doesn't hide it */
const LOUPE_GAP = 24;

/**
 * S04: the magnifier of the eyedropper: the page around a point (page
 * units), bigger, in a circle above it, with a cross at the point.
 */
export const drawLoupe = (
  canvas: SkCanvas,
  at: { x: number; y: number } | null,
  layers: readonly Layer[],
  position: PagePosition,
  view: Parameters<typeof drawPage>[3],
) => {
  "worklet";
  if (!at) {
    return;
  }
  const screenX = position.x + at.x * position.scale;
  const screenY = position.y + at.y * position.scale;
  const cx = screenX;
  // below the point when there's no room above
  const above = screenY - LOUPE_GAP - LOUPE_RADIUS;
  const cy =
    above - LOUPE_RADIUS < 0 ? screenY + LOUPE_GAP + LOUPE_RADIUS : above;
  const scale = position.scale * LOUPE_ZOOM;
  canvas.save();
  const box = Skia.XYWHRect(
    cx - LOUPE_RADIUS,
    cy - LOUPE_RADIUS,
    2 * LOUPE_RADIUS,
    2 * LOUPE_RADIUS,
  );
  canvas.clipRRect(
    Skia.RRectXY(box, LOUPE_RADIUS, LOUPE_RADIUS),
    ClipOp.Intersect,
    true,
  );
  drawPage(
    canvas,
    layers,
    { x: cx - at.x * scale, y: cy - at.y * scale, scale, isMoving: false },
    view,
  );
  canvas.restore();
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(2);
  paint.setColor(Skia.Color("#868e96"));
  canvas.drawCircle(cx, cy, LOUPE_RADIUS, paint);
  canvas.drawLine(cx - 8, cy, cx + 8, cy, paint);
  canvas.drawLine(cx, cy - 8, cx, cy + 8, paint);
};
