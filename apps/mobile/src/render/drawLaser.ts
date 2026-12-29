import { PaintStyle, Skia, StrokeCap } from "react-native-skia";

import { getLaserSizes, LASER_COLOR } from "../laser";

import type { SkCanvas } from "react-native-skia";

/** how wide the trail is at the pen, on screen */
const LASER_WIDTH = 6;

/** The laser trail, as it is at `now`. */
export const drawLaser = (
  canvas: SkCanvas,
  trail: readonly number[],
  now: number,
  scale: number,
) => {
  "worklet";
  if (trail.length < 6) {
    return;
  }
  const sizes = getLaserSizes(trail, now);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setColor(Skia.Color(LASER_COLOR));
  for (let i = 1; i < sizes.length; i++) {
    const size = Math.min(sizes[i - 1], sizes[i]);
    if (size > 0) {
      paint.setStrokeWidth((LASER_WIDTH * size) / scale);
      const at = i * 3;
      canvas.drawLine(
        trail[at - 3],
        trail[at - 2],
        trail[at],
        trail[at + 1],
        paint,
      );
    }
  }
};
