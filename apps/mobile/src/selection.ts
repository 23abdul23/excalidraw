import {
  getElementAbsoluteCoords,
  getElementBounds,
  isTextElement,
} from "@excalidraw/element";

import { getElementAt } from "./hitTest";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { HitOptions } from "./hitTest";

type Point = { x: number; y: number };

/** a movement shorter than this, in dp, is a tap */
const TAP_SLOP = 10;

/**
 * The elements selected by a tap or a box drawn from `start` to `end`: a tap
 * selects the element there, or nothing; a box the elements wholly inside it,
 * as on the website. While adding, a tap adds or removes its element and a
 * box adds to what was selected.
 */
export const select = (
  elements: readonly NonDeletedExcalidrawElement[],
  start: Point,
  end: Point,
  options: HitOptions & { selectedIds: ReadonlySet<string>; isAdding: boolean },
): Set<string> => {
  const { selectedIds, isAdding } = options;
  const isTap =
    Math.hypot(end.x - start.x, end.y - start.y) * options.zoom < TAP_SLOP;
  if (isTap) {
    const hit = getElementAt(elements, start, options);
    if (!isAdding) {
      return new Set(hit ? [hit.id] : []);
    }
    const ids = new Set(selectedIds);
    if (hit && !ids.delete(hit.id)) {
      ids.add(hit.id);
    }
    return ids;
  }
  const left = Math.min(start.x, end.x);
  const right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const bottom = Math.max(start.y, end.y);
  const elementsMap = new Map(elements.map((element) => [element.id, element]));
  const inside = elements.filter((element) => {
    if (element.locked || (isTextElement(element) && element.containerId)) {
      return false;
    }
    const [x1, y1, x2, y2] = getElementBounds(
      element,
      elementsMap as unknown as ElementsMap,
    );
    return x1 >= left && x2 <= right && y1 >= top && y2 <= bottom;
  });
  return new Set([
    ...(isAdding ? selectedIds : []),
    ...inside.map(({ id }) => id),
  ]);
};

/** the box around an element, unturned, and its angle: [left, top, right, bottom, angle] */
export type SelectionBox = [number, number, number, number, number];

export const getSelectionBox = (
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
): SelectionBox => {
  const [x1, y1, x2, y2] = getElementAbsoluteCoords(element, elementsMap);
  return [x1, y1, x2, y2, element.angle];
};
