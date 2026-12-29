import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  DEFAULT_STICKY_NOTE_SIZE,
} from "@excalidraw/common";
import {
  getDefaultRoundnessTypeForElement,
  getStickyNoteMinSize,
  newElement,
  newStickyNoteElement,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { frameToElement } from "./frames";

export type ShapeKind =
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "stickynote"
  | "frame";

/** a tap places a shape this large, in page units */
export const TAP_SIZE = 100;

/** a tap places a frame this large: room to draw in */
const FRAME_TAP_SIZE = 300;

/** the size of the shape a tap (or a drop from the toolbar) places */
export const getTapSize = (kind: ShapeKind) =>
  kind === "stickynote"
    ? DEFAULT_STICKY_NOTE_SIZE
    : kind === "frame"
    ? FRAME_TAP_SIZE
    : TAP_SIZE;

/**
 * The box of a shape dragged from x0, y0 to x1, y1: a square (or circle) with
 * `keepRatio`, around the start with `fromCenter`. [left, top, width, height]
 */
export const getShapeBox = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  keepRatio: boolean,
  fromCenter: boolean,
) => {
  "worklet";
  let dx = x1 - x0;
  let dy = y1 - y0;
  if (keepRatio) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * size;
    dy = Math.sign(dy || 1) * size;
  }
  if (fromCenter) {
    return [
      x0 - Math.abs(dx),
      y0 - Math.abs(dy),
      2 * Math.abs(dx),
      2 * Math.abs(dy),
    ];
  }
  return [
    Math.min(x0, x0 + dx),
    Math.min(y0, y0 + dy),
    Math.abs(dx),
    Math.abs(dy),
  ];
};

/**
 * A new shape, with the website's default style in the pen's colour. A drag
 * shorter than `tapSlop` (in page units) is a tap: a shape of TAP_SIZE around it.
 */
export const shapeToElement = (
  kind: ShapeKind,
  start: { x: number; y: number },
  end: { x: number; y: number },
  options: {
    keepRatio: boolean;
    fromCenter: boolean;
    color: string;
    /** "transparent" (the default) for none */
    background?: string;
    tapSlop: number;
  },
): NonDeletedExcalidrawElement => {
  const isTap = Math.hypot(end.x - start.x, end.y - start.y) < options.tapSlop;
  if (kind === "stickynote") {
    return stickyNoteToElement(start, end, isTap, options.fromCenter);
  }
  const size = getTapSize(kind);
  const [x, y, width, height] = isTap
    ? [start.x - size / 2, start.y - size / 2, size, size]
    : getShapeBox(
        start.x,
        start.y,
        end.x,
        end.y,
        options.keepRatio,
        options.fromCenter,
      );
  if (kind === "frame") {
    return frameToElement({ x, y, width, height });
  }
  const element = newElement({
    type: kind,
    x,
    y,
    width,
    height,
    strokeColor: options.color,
    backgroundColor: options.background ?? "transparent",
  });
  // (the website's default edges are round, but an ellipse has none)
  return kind === "ellipse"
    ? element
    : { ...element, roundness: getDefaultRoundnessTypeForElement(element) };
};

/**
 * A sticky note as the website makes one: a tap places the default square
 * around the point; a drag sizes a square (Shift frees it there, which a
 * tablet lacks), at least as large as one line of its label needs, growing
 * away from where the pen came down (or around it, `fromCenter`).
 */
const stickyNoteToElement = (
  start: { x: number; y: number },
  end: { x: number; y: number },
  isTap: boolean,
  fromCenter: boolean,
) => {
  const min = getStickyNoteMinSize({
    fontSize: DEFAULT_FONT_SIZE,
    fontFamily: DEFAULT_FONT_FAMILY,
  });
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const size = isTap
    ? getTapSize("stickynote")
    : Math.max(
        (fromCenter ? 2 : 1) * Math.max(Math.abs(dx), Math.abs(dy)),
        min.width,
        min.height,
      );
  const [x, y] =
    isTap || fromCenter
      ? [start.x - size / 2, start.y - size / 2]
      : [dx < 0 ? start.x - size : start.x, dy < 0 ? start.y - size : start.y];
  const element = newStickyNoteElement({
    type: "stickynote",
    x,
    y,
    width: size,
    height: size,
  });
  return {
    ...element,
    roundness: getDefaultRoundnessTypeForElement(element),
  } as NonDeletedExcalidrawElement;
};
