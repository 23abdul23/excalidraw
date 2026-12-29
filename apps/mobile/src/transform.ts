import {
  dragSelectedElements,
  Scene,
  transformElements,
} from "@excalidraw/element";

import type { TransformHandleType } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

/**
 * Runs an engine function that changes elements in place on copies of them,
 * and gives the copies it changed: also the arrows bound to them and their
 * labels, which the engine moves along.
 */
export const change = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  run: (
    scene: Scene,
    selected: NonDeletedExcalidrawElement[],
    originals: Map<string, NonDeletedExcalidrawElement>,
  ) => void,
): NonDeletedExcalidrawElement[] => {
  // (the shown elements are kept for what they show)
  const copies = elements.map((element) => ({ ...element }));
  const originals = new Map(elements.map((element) => [element.id, element]));
  const scene = new Scene(copies, { skipValidation: true });
  run(
    scene,
    copies.filter(({ id }) => selectedIds.has(id)),
    originals,
  );
  return copies.filter(
    (copy) => copy.version !== originals.get(copy.id)!.version,
  );
};

/** The selected elements moved, as on the website. */
export const moveSelected = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  dx: number,
  dy: number,
) =>
  change(elements, selectedIds, (scene, selected, originals) =>
    dragSelectedElements(
      { originalElements: originals },
      selected,
      { x: dx, y: dy },
      scene,
      { x: 0, y: 0 },
      null,
    ),
  );

/**
 * The selected elements resized or turned by a handle dragged to a point, as
 * on the website. `center` is that of the selection when the pen came down.
 */
export const transformSelected = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  handle: TransformHandleType,
  point: { x: number; y: number },
  center: { x: number; y: number },
  { keepRatio = false, fromCenter = false } = {},
) =>
  change(elements, selectedIds, (scene, selected, originals) =>
    transformElements(
      originals,
      handle,
      selected,
      scene,
      false,
      fromCenter,
      keepRatio,
      point.x,
      point.y,
      center.x,
      center.y,
    ),
  );
