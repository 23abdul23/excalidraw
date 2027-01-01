// X08: the "+T" knob past each free end of the selected arrow.
import { PaintStyle, Skia } from "react-native-skia";

import { HANDLE_SIZE } from "../selection";
import { getKnobPoint } from "../tipText";

import { SELECTION_COLOR } from "./drawSelection";

import type { TipEnd } from "../tipText";
import type { SkCanvas } from "react-native-skia";

/** Draws the knobs: a white disc with "+T" drawn in lines (no font needed). */
export const drawTipKnobs = (
  canvas: SkCanvas,
  ends: readonly TipEnd[],
  scale: number,
) => {
  "worklet";
  if (!ends.length) {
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
  const radius = (0.6 * HANDLE_SIZE) / scale;
  const unit = radius / 3;
  for (const end of ends) {
    const { x, y } = getKnobPoint(end, scale);
    canvas.drawCircle(x, y, radius, fill);
    canvas.drawCircle(x, y, radius, paint);
    // "+" on the left, "T" on the right
    const px = x - unit * 1.1;
    canvas.drawLine(px - unit * 0.8, y, px + unit * 0.8, y, paint);
    canvas.drawLine(px, y - unit * 0.8, px, y + unit * 0.8, paint);
    const tx = x + unit * 1.1;
    canvas.drawLine(
      tx - unit * 0.9,
      y - unit,
      tx + unit * 0.9,
      y - unit,
      paint,
    );
    canvas.drawLine(tx, y - unit, tx, y + unit, paint);
  }
};
