import { arrayToMap } from "@excalidraw/common";
import { getCommonBounds, syncMovedIndices } from "@excalidraw/element";

import type {
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

/**
 * New elements moved to be centred on the point, indexed to go above
 * `above` (the topmost element), for `NoteEditor.addAll` (SD06, M01).
 */
export const placeOnTop = (
  made: readonly ExcalidrawElement[],
  center: { x: number; y: number },
  above?: ExcalidrawElement,
) => {
  const [left, top, right, bottom] = getCommonBounds(
    made as NonDeletedExcalidrawElement[],
  );
  const dx = center.x - (left + right) / 2;
  const dy = center.y - (top + bottom) / 2;
  const elements = made.map((element) => ({
    ...element,
    x: element.x + dx,
    y: element.y + dy,
  })) as OrderedExcalidrawElement[];
  syncMovedIndices(
    above ? [above as OrderedExcalidrawElement, ...elements] : elements,
    arrayToMap(elements),
  );
  return elements;
};
