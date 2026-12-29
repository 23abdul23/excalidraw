import {
  getElementsCorners,
  getReferenceSnapPoints,
} from "excalidraw-snapping";
import { PaintStyle, Skia } from "react-native-skia";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { snapToGrid } from "./grid";

import type { SkCanvas } from "react-native-skia";

import type { SelectionBox } from "./selection";

/** the website's snap distance, in pixels */
const SNAP_DISTANCE = 8;
/** the website's snap line colour */
const SNAP_COLOR = "#ff6b6b";

/** points (x, y, x, y...) of the selection, and of the rest, to snap to */
export type SnapTargets = { own: number[]; others: number[] };

/**
 * V02: the website's snap points: the corners and centres of what moves, and
 * of the other elements in view (`view` in page units).
 */
export const getSnapTargets = (
  elements: readonly NonDeletedExcalidrawElement[],
  selected: readonly NonDeletedExcalidrawElement[],
  /** what moves along with the selection, as bound arrows and labels */
  moved: ReadonlySet<string>,
  elementsMap: ElementsMap,
  view: { x: number; y: number; width: number; height: number; scale: number },
): SnapTargets => ({
  own: getElementsCorners(selected, elementsMap).flat(),
  others: getReferenceSnapPoints(
    elements.filter(({ id }) => !moved.has(id)),
    [],
    {
      width: view.width,
      height: view.height,
      zoom: { value: view.scale },
      offsetLeft: 0,
      offsetTop: 0,
      scrollX: view.x / view.scale,
      scrollY: view.y / view.scale,
    },
    elementsMap,
  ).flat(),
});

/** the nearest snap of `own` points moved by `delta` to `others`, on one axis */
const getNearest = (
  own: number[],
  others: number[],
  axis: 0 | 1,
  delta: number,
  distance: number,
) => {
  "worklet";
  let best: { offset: number; from: number; to: number } | null = null;
  for (let i = axis; i < own.length; i += 2) {
    for (let j = axis; j < others.length; j += 2) {
      const offset = others[j] - (own[i] + delta);
      if (
        Math.abs(offset) <= distance &&
        (!best || Math.abs(offset) < Math.abs(best.offset))
      ) {
        best = { offset, from: i - axis, to: j - axis };
      }
    }
  }
  return best;
};

/**
 * Where the pen takes the selection, snapped as on the website: a move snaps
 * the selection's corners and centre to those of other elements (V02), else
 * its top left corner to the grid (V01); a resize snaps the pen to the grid.
 * `lines` are the snap lines to show (x0, y0, x1, y1...).
 */
export const snapMove = (
  handle: string,
  start: { x: number; y: number },
  frame: SelectionBox,
  x: number,
  y: number,
  gridSize: number,
  targets: SnapTargets | null,
  scale: number,
) => {
  "worklet";
  const lines: number[] = [];
  if (handle === "rotation") {
    return { point: { x, y }, lines };
  }
  if (handle !== "move") {
    return {
      point: { x: snapToGrid(x, gridSize), y: snapToGrid(y, gridSize) },
      lines,
    };
  }
  const delta = [x - start.x, y - start.y];
  for (const axis of [0, 1] as const) {
    const near =
      targets &&
      getNearest(
        targets.own,
        targets.others,
        axis,
        delta[axis],
        SNAP_DISTANCE / scale,
      );
    if (near && targets) {
      delta[axis] += near.offset;
      lines.push(axis, near.from, near.to);
    } else if (gridSize) {
      delta[axis] =
        snapToGrid(frame[axis] + delta[axis], gridSize) - frame[axis];
    }
  }
  // (once both axes are known, the lines go from where the points end up)
  const shown: number[] = [];
  for (let i = 0; i < lines.length; i += 3) {
    const from = lines[i + 1];
    const to = lines[i + 2];
    shown.push(
      targets!.own[from] + delta[0],
      targets!.own[from + 1] + delta[1],
      targets!.others[to],
      targets!.others[to + 1],
    );
  }
  return {
    point: { x: start.x + delta[0], y: start.y + delta[1] },
    lines: shown,
  };
};

/** Draws the snap lines, with a cross at each end, as on the website. */
export const drawSnapLines = (
  canvas: SkCanvas,
  lines: readonly number[],
  scale: number,
) => {
  "worklet";
  if (!lines.length) {
    return;
  }
  const paint = Skia.Paint();
  paint.setColor(Skia.Color(SNAP_COLOR));
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(1 / scale);
  paint.setAntiAlias(true);
  const size = 2 / scale;
  for (let i = 0; i < lines.length; i += 4) {
    canvas.drawLine(lines[i], lines[i + 1], lines[i + 2], lines[i + 3], paint);
    for (const at of [i, i + 2]) {
      const px = lines[at];
      const py = lines[at + 1];
      canvas.drawLine(px - size, py - size, px + size, py + size, paint);
      canvas.drawLine(px - size, py + size, px + size, py - size, paint);
    }
  }
};
