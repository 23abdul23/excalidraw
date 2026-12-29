// O07 and X09: duplicate, as the website's "Duplicate" does.
import { arrayToMap, DEFAULT_GRID_SIZE } from "@excalidraw/common";
import {
  advanceDuplicatedListMarkers,
  duplicateElements,
  isBoundToContainer,
  Scene,
  syncMovedIndices,
} from "@excalidraw/element";

import { getSelectionState } from "./arrange";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

/**
 * Copies of the selection with their labels and frames' contents, each just
 * above its original, moved by `dx`, `dy` (the website's 10 by default).
 * List markers go up (`1.` gives `2.`), in the same step here. Gives the
 * copies, the originals they changed, and what to select: the copies.
 */
export const duplicateSelected = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
  dx = DEFAULT_GRID_SIZE / 2,
  dy = DEFAULT_GRID_SIZE / 2,
) => {
  const copies = elements.map((element) => ({ ...element }));
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  const state = getSelectionState(elements, selectedIds, editingGroupId);
  const selected = new Scene(copies, {
    skipValidation: true,
  }).getSelectedElements({
    selectedElementIds: state.selectedElementIds,
    includeBoundTextElement: true,
    includeElementsInFrames: true,
  });
  const { duplicatedElements, elementsWithDuplicates } = duplicateElements({
    type: "in-place",
    elements: copies,
    idsOfElementsToDuplicate: arrayToMap(selected),
    appState: state,
    randomizeSeed: true,
    overrides: ({ origElement, origIdToDuplicateId }) => ({
      x: origElement.x + dx,
      y: origElement.y + dy,
      frameId:
        (origElement.frameId && origIdToDuplicateId.get(origElement.frameId)) ??
        origElement.frameId,
    }),
  });
  syncMovedIndices(elementsWithDuplicates, arrayToMap(duplicatedElements));
  const scene = new Scene(elementsWithDuplicates, { skipValidation: true });
  advanceDuplicatedListMarkers(duplicatedElements, scene);
  const added = duplicatedElements.map(
    ({ id }) => scene.getElement(id) as NonDeletedExcalidrawElement,
  );
  const isAdded = new Set(added.map(({ id }) => id));
  return {
    added,
    changed: (scene.getNonDeletedElements() as NonDeletedExcalidrawElement[])
      .filter(({ id }) => !isAdded.has(id))
      .filter(({ id, version }) => version !== versions.get(id)),
    selectedIds: added
      .filter((element) => !isBoundToContainer(element))
      .map(({ id }) => id),
  };
};
