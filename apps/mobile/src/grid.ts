import { DEFAULT_GRID_SIZE, DEFAULT_GRID_STEP } from "@excalidraw/common";
import { Skia } from "react-native-skia";

import type { SkCanvas } from "react-native-skia";

import type { Bounds } from "./bands";

export const GRID_SIZE = DEFAULT_GRID_SIZE;

/** the website's grid colours (staticScene.ts), light theme */
export const GRID_COLORS = { bold: "#dddddd", regular: "#e5e5e5" };

/** The nearest point of the grid, as the engine's getGridPoint; `size` 0 for
 * no grid. */
export const snapToGrid = (value: number, size: number) => {
  "worklet";
  return size ? Math.round(value / size) * size : value;
};

/**
 * Draws the website's grid over `bounds` (page coordinates), at `zoom`
 * pixels per unit: lines every 20, bold every 100; the thin ones only where
 * they are 10 pixels or more apart, as on the website.
 */
export const drawGrid = (
  canvas: SkCanvas,
  bounds: Bounds,
  zoom: number,
  colors: typeof GRID_COLORS,
) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(false);
  paint.setStrokeWidth(1 / zoom);
  const isThin = GRID_SIZE * zoom >= 10;
  const dash = Skia.PathEffect.MakeDash([3 / zoom, 3 / zoom], 0);
  const step = GRID_SIZE * DEFAULT_GRID_STEP;
  const lines = (from: number, to: number, draw: (at: number) => void) => {
    for (
      let at = Math.floor(from / GRID_SIZE) * GRID_SIZE;
      at <= to;
      at += GRID_SIZE
    ) {
      const isBold = Math.round(at) % step === 0;
      if (isBold || isThin) {
        paint.setColor(Skia.Color(isBold ? colors.bold : colors.regular));
        // (the thin ones dashed, as on the website)
        paint.setPathEffect(isBold ? null : dash);
        draw(at);
      }
    }
  };
  const { left, top, right, bottom } = bounds;
  lines(left, right, (x) => canvas.drawLine(x, top, x, bottom, paint));
  lines(top, bottom, (y) => canvas.drawLine(left, y, right, y, paint));
};
