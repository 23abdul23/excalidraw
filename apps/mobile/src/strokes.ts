import {
  DEFAULT_ELEMENT_STROKE_PICKS,
  DEFAULT_STROKE_STREAMLINE_PRECISE,
  FREEDRAW_STROKE_WIDTH,
} from "@excalidraw/common";
import { newFreeDrawElement } from "@excalidraw/element";
import {
  distanceToLineSegment,
  lineSegment,
  lineSegmentsDistance,
  pointDistance,
  pointFrom,
} from "@excalidraw/math";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

const [black, red, green, blue, yellow] = DEFAULT_ELEMENT_STROKE_PICKS;

export const PEN_COLORS = [
  { name: "Black", color: black },
  { name: "Red", color: red },
  { name: "Green", color: green },
  { name: "Blue", color: blue },
  { name: "Yellow", color: yellow },
];

export const PEN_WIDTHS = [
  { name: "Thin line", width: FREEDRAW_STROKE_WIDTH.thin },
  { name: "Medium line", width: FREEDRAW_STROKE_WIDTH.medium },
  { name: "Bold line", width: FREEDRAW_STROKE_WIDTH.bold },
];

export type Pen = { color: string; width: number };

/** the website's defaults */
export const DEFAULT_PEN: Pen = {
  color: black,
  width: FREEDRAW_STROKE_WIDTH.medium,
};

/** width of the live ink that comes closest to what the engine draws */
export const getBrushWidth = (width: number, hasPressure: boolean) =>
  width * (hasPressure ? 6 : 2.8);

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
  { color, width }: Pen = DEFAULT_PEN,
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
    strokeColor: color,
    strokeWidth: width,
    simulatePressure: false,
    strokeOptions: {
      variability: hasPressure ? "variable" : "constant",
      streamline: DEFAULT_STROKE_STREAMLINE_PRECISE,
    },
    points,
    pressures,
  });
};

export const ERASER_WIDTH = 16;

const getSegments = (points: LocalPoint[]) =>
  // (a dot has only one point)
  (points.length > 1 ? points.slice(1) : points).map((point, i) =>
    lineSegment(points[i], point),
  );

const getPointBounds = (points: readonly LocalPoint[]) => {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
};

/** The strokes that the eraser's points (x, y and pressure of each) touch. */
export const getErasedStrokes = (
  strokes: readonly ExcalidrawFreeDrawElement[],
  eraserPoints: readonly number[],
) => {
  const thin = thinStroke(eraserPoints);
  const eraser: LocalPoint[] = [];
  for (let i = 0; i < thin.length; i += 3) {
    eraser.push(pointFrom<LocalPoint>(thin[i], thin[i + 1]));
  }
  const eraserSegments = getSegments(eraser).map((segment) => ({
    segment,
    bounds: getPointBounds(segment),
  }));

  return strokes.filter((stroke) => {
    const reach = (ERASER_WIDTH + getBrushWidth(stroke.strokeWidth, false)) / 2;
    const points = stroke.points.map(([x, y]) =>
      pointFrom<LocalPoint>(stroke.x + x, stroke.y + y),
    );
    const { left, top, right, bottom } = getPointBounds(points);
    // the exact check is slow
    const near = eraserSegments.filter(
      ({ bounds }) =>
        left - reach < bounds.right &&
        right + reach > bounds.left &&
        top - reach < bounds.bottom &&
        bottom + reach > bounds.top,
    );
    return (
      near.length > 0 &&
      getSegments(points).some((line) =>
        near.some(({ segment }) => lineSegmentsDistance(line, segment) < reach),
      )
    );
  });
};
