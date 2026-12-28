import {
  DEFAULT_STROKE_STREAMLINE_PRECISE,
  FREEDRAW_STROKE_WIDTH,
} from "@excalidraw/common";
import { newFreeDrawElement } from "@excalidraw/element";
import {
  distanceToLineSegment,
  lineSegment,
  pointDistance,
  pointFrom,
} from "@excalidraw/math";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

export const INK_COLOR = "#1e1e1e";

/** the website's default for the pen */
const STROKE_WIDTH = FREEDRAW_STROKE_WIDTH.medium;

/** width of the live ink that comes closest to what the engine draws */
export const getBrushWidth = (hasPressure: boolean) =>
  STROKE_WIDTH * (hasPressure ? 6 : 2.8);

/** how far a stroke may move by leaving out points, in page units */
const MAX_SHIFT = 0.05;
/** the same along the stroke, where it shows only in corners and at the end */
const MAX_LAG = 0.2;
const MAX_PRESSURE_CHANGE = 0.03;

/**
 * Leaves out points (x, y and pressure of each) that hardly change the line.
 * Compares the smoothed lines that the engine draws, as its smoothing depends
 * on the distance between points.
 */
export const thinStroke = (stroke: readonly number[]) => {
  const weight = 1 - DEFAULT_STROKE_STREAMLINE_PRECISE;
  const smooth = (from: LocalPoint, i: number) =>
    pointFrom<LocalPoint>(
      from[0] + weight * (stroke[i] - from[0]),
      from[1] + weight * (stroke[i + 1] - from[1]),
    );

  // the smoothed line through all points, and the end of the one through those
  // that are kept
  const line = [pointFrom<LocalPoint>(stroke[0], stroke[1])];
  for (let i = 3; i < stroke.length; i += 3) {
    line.push(smooth(line[line.length - 1], i));
  }
  let end = line[0];
  let kept = 0;
  const result = stroke.slice(0, 3);

  const canSkipTo = (next: number) => {
    const newEnd = smooth(end, 3 * next);
    if (pointDistance(newEnd, line[next]) > MAX_LAG) {
      return false;
    }
    const pressure = stroke[3 * kept + 2];
    const slope = (stroke[3 * next + 2] - pressure) / (next - kept);
    for (let i = kept + 1; i < next; i++) {
      const change = stroke[3 * i + 2] - pressure - slope * (i - kept);
      if (
        Math.abs(change) > MAX_PRESSURE_CHANGE ||
        distanceToLineSegment(line[i], lineSegment(end, newEnd)) > MAX_SHIFT
      ) {
        return false;
      }
    }
    return true;
  };

  const last = line.length - 1;
  for (let i = 1; i <= last; i++) {
    // (at most 50 in a row, or a resting pen would take long)
    if (i === last || i - kept >= 50 || !canSkipTo(i + 1)) {
      end = smooth(end, 3 * i);
      kept = i;
      result.push(...stroke.slice(3 * i, 3 * i + 3));
    }
  }
  return result;
};

const round = (value: number, digits: number) => Number(value.toFixed(digits));

/**
 * Makes an element of the pen's points (x, y and pressure of each, in page
 * coordinates), the way the website does while drawing. Leaves out digits and
 * points that can't be seen, to save space.
 */
export const strokeToElement = (
  penPoints: readonly number[],
  hasPressure: boolean,
): ExcalidrawFreeDrawElement => {
  const stroke = thinStroke(penPoints);
  const x = round(stroke[0], 2);
  const y = round(stroke[1], 2);
  const points: LocalPoint[] = [];
  const pressures: number[] = [];
  for (let i = 0; i < stroke.length; i += 3) {
    points.push(
      pointFrom<LocalPoint>(
        round(stroke[i] - x, 2),
        round(stroke[i + 1] - y, 2),
      ),
    );
    pressures.push(round(stroke[i + 2], 3));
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
