import {
  DEFAULT_STROKE_STREAMLINE_PRECISE,
  FREEDRAW_STROKE_WIDTH,
} from "@excalidraw/common";
import { newFreeDrawElement } from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

export const INK_COLOR = "#1e1e1e";

/** the website's default for the pen */
const STROKE_WIDTH = FREEDRAW_STROKE_WIDTH.medium;

/** width of the live ink that comes closest to what the engine draws */
export const getBrushWidth = (hasPressure: boolean) =>
  STROKE_WIDTH * (hasPressure ? 6 : 2.8);

/**
 * Makes an element of the pen's points (x, y and pressure of each, in page
 * coordinates), the way the website does while drawing.
 */
export const strokeToElement = (
  stroke: readonly number[],
  hasPressure: boolean,
): ExcalidrawFreeDrawElement => {
  const [x, y] = stroke;
  const points: LocalPoint[] = [];
  const pressures: number[] = [];
  for (let i = 0; i < stroke.length; i += 3) {
    points.push(pointFrom<LocalPoint>(stroke[i] - x, stroke[i + 1] - y));
    pressures.push(stroke[i + 2]);
  }
  // as on the website, so that a dot isn't infinitely small
  const last = points[points.length - 1];
  if (last[0] === 0 && last[1] === 0) {
    points[points.length - 1] = pointFrom<LocalPoint>(0.0001, 0.0001);
  }
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return newFreeDrawElement({
    type: "freedraw",
    x,
    y,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
    strokeColor: INK_COLOR,
    strokeWidth: STROKE_WIDTH,
    simulatePressure: false,
    strokeOptions: {
      variability: hasPressure ? "variable" : "constant",
      streamline: DEFAULT_STROKE_STREAMLINE_PRECISE,
    },
    points,
    pressures,
  });
};

/** Whether the eraser's points (x, y and pressure of each) touch a stroke. */
export const isErased = (
  element: ExcalidrawFreeDrawElement,
  eraser: readonly number[],
) => {
  const RADIUS = 8;
  return element.points.some(([x, y]) => {
    for (let i = 0; i < eraser.length; i += 3) {
      const distance = Math.hypot(
        element.x + x - eraser[i],
        element.y + y - eraser[i + 1],
      );
      if (distance < RADIUS) {
        return true;
      }
    }
    return false;
  });
};
