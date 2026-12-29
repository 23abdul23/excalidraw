import { arrayToMap } from "@excalidraw/common";
import {
  getElementBounds,
  getElementLineSegments,
  isPointInElement,
  shouldTestInside,
} from "@excalidraw/element";
import { lineSegment, lineSegmentsDistance, pointFrom } from "@excalidraw/math";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math";

import { ERASER_WIDTH, getErasedStrokes, thinStroke } from "./strokes";

/**
 * The ids of the elements that the eraser's points (x, y and pressure of
 * each) touch, by the website's rules: strokes, the outline of every other
 * element, or its inside where that can be grabbed (filled, text, images);
 * whole groups, a label with its shape; never locked ones. A label's shape
 * takes the label along when deleted.
 */
export const getErasedIds = (
  elements: readonly NonDeletedExcalidrawElement[],
  eraserPoints: readonly number[],
) => {
  const unlocked = elements.filter(({ locked }) => !locked);
  const map = arrayToMap(elements);
  const thin = thinStroke(eraserPoints);
  const eraser: GlobalPoint[] = [];
  for (let i = 0; i < thin.length; i += 3) {
    eraser.push(pointFrom<GlobalPoint>(thin[i], thin[i + 1]));
  }
  const segments = eraser.map((point, i) =>
    lineSegment(eraser[Math.max(i - 1, 0)], point),
  );
  const xs = eraser.map(([x]) => x);
  const ys = eraser.map(([, y]) => y);
  const [left, top, right, bottom] = [
    Math.min(...xs),
    Math.min(...ys),
    Math.max(...xs),
    Math.max(...ys),
  ];

  const hits = new Set(
    getErasedStrokes(
      unlocked.flatMap((element) =>
        element.type === "freedraw" ? [element] : [],
      ),
      eraserPoints,
    ).map(({ id }) => id),
  );
  for (const element of unlocked) {
    if (element.type === "freedraw") {
      continue;
    }
    const reach = (ERASER_WIDTH + element.strokeWidth) / 2;
    const [x1, y1, x2, y2] = getElementBounds(element, map);
    // the exact check is slow
    if (
      x1 - reach > right ||
      x2 + reach < left ||
      y1 - reach > bottom ||
      y2 + reach < top
    ) {
      continue;
    }
    if (
      (shouldTestInside(element) &&
        eraser.some((point) => isPointInElement(point, element, map))) ||
      getElementLineSegments(element, map).some((outline) =>
        segments.some(
          (segment) => lineSegmentsDistance(outline, segment) <= reach,
        ),
      )
    ) {
      hits.add(element.id);
    }
  }

  const erased = new Set(hits);
  for (const id of hits) {
    const element = map.get(id)!;
    const group = element.groupIds.at(-1);
    if (group) {
      for (const other of unlocked) {
        if (other.groupIds.includes(group)) {
          erased.add(other.id);
        }
      }
    }
    if (element.type === "text" && element.containerId) {
      erased.add(element.containerId);
    }
  }
  return [...erased];
};
