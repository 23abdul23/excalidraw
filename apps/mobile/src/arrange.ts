// O01-O03: layers, align and distribute, by the website's own engine functions.
import {
  alignElements,
  distributeElements,
  getSelectedElementsByGroup,
  isFrameLikeElement,
  moveAllLeft,
  moveAllRight,
  moveOneLeft,
  moveOneRight,
  selectGroupsFromGivenElements,
  updateFrameMembershipOfSelectedElements,
} from "@excalidraw/element";

import { change } from "./transform";

import type { Alignment, Distribution } from "@excalidraw/element";
import type {
  ElementsMap,
  ElementsState,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

export type Layer = "backward" | "toBack" | "forward" | "toFront";

/**
 * The selection as the engine's functions take it, with the groups it holds
 * whole (inside `editingGroupId`, only the groups in it).
 */
export const getSelectionState = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null = null,
): Pick<
  ElementsState,
  "selectedElementIds" | "selectedGroupIds" | "editingGroupId"
> => {
  const selectedElementIds = Object.fromEntries(
    [...selectedIds].map((id) => [id, true as const]),
  );
  const state = { selectedElementIds, selectedGroupIds: {}, editingGroupId };
  return {
    ...state,
    selectedGroupIds: selectGroupsFromGivenElements(
      elements.filter(({ id }) => selectedIds.has(id)),
      state,
    ),
  };
};

/**
 * The elements given new places among the others (their `index`), as the
 * website's "send backward", "send to back", "bring forward" and "bring to
 * front" do: labels and frames' contents go with them.
 */
export const reorder = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  layer: Layer,
  editingGroupId: string | null = null,
) => {
  const indices = new Map(elements.map(({ id, index }) => [id, index]));
  return change(elements, selectedIds, (scene) => {
    const all = scene.getElementsIncludingDeleted();
    const state = getSelectionState(elements, selectedIds, editingGroupId);
    if (layer === "backward") {
      moveOneLeft(all, state, scene);
    } else if (layer === "forward") {
      moveOneRight(all, state, scene);
    } else if (layer === "toBack") {
      moveAllLeft(all, state);
    } else {
      moveAllRight(all, state);
    }
    // (the engine can give one the index it had)
  }).filter(({ id, index }) => index !== indices.get(id));
};

/** how many parts the selection moves as: a group is one */
const countParts = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const selected = elements.filter(({ id }) => selectedIds.has(id));
  return selected.some(isFrameLikeElement)
    ? // (the website doesn't align or distribute frames yet)
      0
    : getSelectedElementsByGroup(
        selected,
        new Map(elements.map((element) => [element.id, element])) as never,
        getSelectionState(elements, selectedIds, editingGroupId),
      ).length;
};

/** whether the selection can be aligned: 2 or more parts, no frame */
export const canAlign = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null = null,
) => countParts(elements, selectedIds, editingGroupId) >= 2;

/** whether it can be distributed: 3 or more parts, no frame */
export const canDistribute = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null = null,
) => countParts(elements, selectedIds, editingGroupId) >= 3;

/**
 * Runs an alignment or distribution on the selection, and takes what it moves
 * out of a frame out of it, as the website does. Bound arrows follow.
 */
const moveParts = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
  run: (
    scene: Parameters<Parameters<typeof change>[2]>[0],
    selected: NonDeletedExcalidrawElement[],
    state: ReturnType<typeof getSelectionState>,
  ) => void,
) =>
  change(elements, selectedIds, (scene, selected) => {
    const state = getSelectionState(elements, selectedIds, editingGroupId);
    run(scene, selected, state);
    updateFrameMembershipOfSelectedElements(
      scene.getNonDeletedElements(),
      {
        ...state,
        selectedElementsAreBeingDragged: false,
        frameToHighlight: null,
      },
      { scene },
    );
  });

export const align = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  alignment: Alignment,
  editingGroupId: string | null = null,
) =>
  moveParts(elements, selectedIds, editingGroupId, (scene, selected, state) =>
    alignElements(selected, alignment, scene, state),
  );

export const distribute = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  distribution: Distribution,
  editingGroupId: string | null = null,
) =>
  moveParts(elements, selectedIds, editingGroupId, (scene, selected, state) =>
    distributeElements(
      selected,
      scene.getNonDeletedElementsMap() as ElementsMap,
      distribution,
      state,
      scene,
    ),
  );
