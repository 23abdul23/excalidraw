import { arrayToMap, DEFAULT_COLLISION_THRESHOLD } from "@excalidraw/common";
import {
  hitElementBoundingBox,
  hitElementBoundText,
  hitElementItself,
  isTextElement,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { GlobalPoint } from "@excalidraw/math";
import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

export type HitOptions = {
  /** screen pixels per page unit */
  zoom: number;
  /** a finger covers more than the pen's tip */
  isFinger: boolean;
  /** hit anywhere in their box, as on the website */
  selectedIds?: ReadonlySet<string>;
};

/** how far from its lines an element is still hit, in page units */
const getThreshold = (
  element: NonDeletedExcalidrawElement,
  { zoom, isFinger }: HitOptions,
) =>
  Math.max(
    element.strokeWidth / 2 + 0.1,
    // (the website's, for a mouse)
    ((isFinger ? 2 : 1) * 0.85 * DEFAULT_COLLISION_THRESHOLD) / zoom,
  );

const isHit = (
  point: GlobalPoint,
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
  threshold: number,
  isSelected: boolean,
) =>
  (isSelected &&
    hitElementBoundingBox(point, element, elementsMap, threshold)) ||
  hitElementBoundText(point, element, elementsMap, threshold) ||
  hitElementItself({ point, element, threshold, elementsMap });

/**
 * The element at a point of the page, as the website finds it: the top one,
 * unless only its box is hit while the lines of the one below are.
 * Elements bottom to top; locked ones and labels (hit with their shape) are
 * skipped. Shortcut: frames, which aren't drawn yet, don't clip.
 */
export const getElementAt = (
  elements: readonly NonDeletedExcalidrawElement[],
  { x, y }: { x: number; y: number },
  options: HitOptions,
): NonDeletedExcalidrawElement | null => {
  const point = pointFrom<GlobalPoint>(x, y);
  const elementsMap = arrayToMap(elements) as unknown as ElementsMap;
  const hits = elements.filter(
    (element) =>
      !element.locked &&
      !(isTextElement(element) && element.containerId) &&
      isHit(
        point,
        element,
        elementsMap,
        getThreshold(element, options),
        !!options.selectedIds?.has(element.id),
      ),
  );
  const top = hits.at(-1);
  if (!top || hits.length === 1) {
    return top ?? null;
  }
  // when they overlap, more precise
  const threshold = getThreshold(top, options) / 2;
  return hitElementBoundText(point, top, elementsMap, threshold) ||
    hitElementItself({ point, element: top, threshold, elementsMap })
    ? top
    : hits[hits.length - 2];
};
