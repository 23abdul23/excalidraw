import { getSizeFromPoints, ROUNDNESS } from "@excalidraw/common";
import { newLinearElement } from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

/** a line being drawn, until JavaScript has made the element */
export type LineDraft = {
  /** the points placed so far, x and y of each, in page units */
  points: number[];
  /** where the pen is while it touches the paper */
  pen: [number, number] | null;
  /** as shown, in the theme */
  color: string;
  /** the first pen-up was a tap: each tap now adds a point */
  isMulti: boolean;
  /** finished: the element replaces it once drawn */
  isDone: boolean;
};

export type LineEnd = { points: number[]; isClosed: boolean };

const isNear = (
  points: number[],
  i: number,
  x: number,
  y: number,
  slop: number,
) => {
  "worklet";
  return Math.hypot(points[i] - x, points[i + 1] - y) < slop;
};

/**
 * One step of drawing a line with the pen (the website's rules, for a pen):
 * a drag draws a straight line; a tap starts a line of several points, each
 * tap adds one, a tap on the last point ends it and one on the first point
 * (of 3 or more) closes it, if `canClose` (not for arrows). `slop` is in
 * page units. Gives the new draft and the line to make, if it ended.
 */
export const lineStep = (
  draft: LineDraft | null,
  phase: "down" | "move" | "up" | "cancel",
  x: number,
  y: number,
  slop: number,
  color: string,
  canClose = true,
): { draft: LineDraft | null; end: LineEnd | null } => {
  "worklet";
  const current = draft && !draft.isDone ? draft : null;
  if (phase === "down") {
    return {
      draft: current
        ? { ...current, pen: [x, y] }
        : { points: [x, y], pen: [x, y], color, isMulti: false, isDone: false },
      end: null,
    };
  }
  if (!current?.pen) {
    return { draft, end: null };
  }
  if (phase === "move") {
    return { draft: { ...current, pen: [x, y] }, end: null };
  }
  if (phase === "cancel") {
    return {
      draft: current.isMulti ? { ...current, pen: null } : null,
      end: null,
    };
  }
  const { points } = current;
  const last = points.length - 2;
  const done = (end: number[], isClosed = false) => ({
    draft: { ...current, points: end, pen: null, isDone: true },
    end: { points: end, isClosed },
  });
  if (!current.isMulti) {
    return isNear(points, 0, x, y, slop)
      ? { draft: { ...current, pen: null, isMulti: true }, end: null }
      : done([...points, x, y]);
  }
  if (isNear(points, last, x, y, slop)) {
    // (one point is no line)
    return points.length >= 4 ? done(points) : { draft: null, end: null };
  }
  if (canClose && points.length >= 6 && isNear(points, 0, x, y, slop)) {
    return done([...points, points[0], points[1]], true);
  }
  return {
    draft: { ...current, points: [...points, x, y], pen: null },
    end: null,
  };
};

/** A line through these points (in page units), in the website's default
 * style: round, so a line of several points curves. */
export const lineToElement = (
  { points, isClosed }: LineEnd,
  color: string,
  /** shown when the line is closed, as on the website */
  background = "transparent",
): NonDeletedExcalidrawElement => {
  const [x, y] = points;
  const local: LocalPoint[] = [];
  for (let i = 0; i < points.length; i += 2) {
    local.push(pointFrom<LocalPoint>(points[i] - x, points[i + 1] - y));
  }
  return {
    ...newLinearElement({
      type: "line",
      x,
      y,
      strokeColor: color,
      backgroundColor: background,
      roundness: { type: ROUNDNESS.PROPORTIONAL_RADIUS },
      points: local,
      polygon: isClosed,
    }),
    ...getSizeFromPoints(local),
  };
};
