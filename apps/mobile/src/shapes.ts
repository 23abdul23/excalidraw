import {
  getDefaultRoundnessTypeForElement,
  newElement,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

export type ShapeKind = "rectangle" | "diamond" | "ellipse";

/** a tap places a shape this large, in page units */
export const TAP_SIZE = 100;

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
    tapSlop: number;
  },
): NonDeletedExcalidrawElement => {
  const isTap = Math.hypot(end.x - start.x, end.y - start.y) < options.tapSlop;
  const [x, y, width, height] = isTap
    ? [start.x - TAP_SIZE / 2, start.y - TAP_SIZE / 2, TAP_SIZE, TAP_SIZE]
    : getShapeBox(
        start.x,
        start.y,
        end.x,
        end.y,
        options.keepRatio,
        options.fromCenter,
      );
  const element = newElement({
    type: kind,
    x,
    y,
    width,
    height,
    strokeColor: options.color,
  });
  // (the website's default edges are round, but an ellipse has none)
  return kind === "ellipse"
    ? element
    : { ...element, roundness: getDefaultRoundnessTypeForElement(element) };
};
