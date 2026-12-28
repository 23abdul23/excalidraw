import { PaintStyle, Skia } from "react-native-skia";

import type { SkCanvas } from "react-native-skia";
import type { SelectionBox } from "../selection";

/** the box being drawn to select, in page coordinates */
export type SelectionDrag = { x0: number; y0: number; x1: number; y1: number };

/** the website's selection colour */
export const SELECTION_COLOR = "#6965db";

/**
 * Draws dashed boxes around the selected elements and the box being drawn,
 * on a canvas in page coordinates. Lines keep their width on the screen.
 */
export const drawSelection = (
  canvas: SkCanvas,
  boxes: readonly SelectionBox[],
  drag: SelectionDrag | null,
  scale: number,
) => {
  "worklet";
  if (!boxes.length && !drag) {
    return;
  }
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setColor(Skia.Color(SELECTION_COLOR));
  paint.setStrokeWidth(1.5 / scale);
  const padding = 6 / scale;
  if (drag) {
    const fill = Skia.Paint();
    fill.setColor(Skia.Color(SELECTION_COLOR));
    fill.setAlphaf(0.1);
    const rect = Skia.XYWHRect(
      Math.min(drag.x0, drag.x1),
      Math.min(drag.y0, drag.y1),
      Math.abs(drag.x1 - drag.x0),
      Math.abs(drag.y1 - drag.y0),
    );
    canvas.drawRect(rect, fill);
    canvas.drawRect(rect, paint);
  }
  paint.setPathEffect(Skia.PathEffect.MakeDash([8 / scale, 4 / scale], 0));
  for (const [left, top, right, bottom, angle] of boxes) {
    canvas.save();
    canvas.rotate(
      (angle * 180) / Math.PI,
      (left + right) / 2,
      (top + bottom) / 2,
    );
    canvas.drawRect(
      Skia.XYWHRect(
        left - padding,
        top - padding,
        right - left + 2 * padding,
        bottom - top + 2 * padding,
      ),
      paint,
    );
    canvas.restore();
  }
};
