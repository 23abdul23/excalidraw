// O04: group, ungroup and edit inside a group, as on the website.
import { arrayToMap, randomId } from "@excalidraw/common";
import {
  addToGroup,
  frameAndChildrenSelectedTogether,
  getBoundTextElement,
  getRootElements,
  getSelectedGroupIds,
  newElementWith,
  removeElementsFromFrame,
  removeFromSelectedGroups,
  syncMovedIndices,
} from "@excalidraw/element";

import { getSelectionState } from "./arrange";
import { isSelectable } from "./selection";
import { change } from "./transform";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

/** the group an element is selected with: its outermost one inside `editingGroupId` */
const getOuterGroup = (
  element: NonDeletedExcalidrawElement,
  editingGroupId: string | null,
) => {
  const at = editingGroupId ? element.groupIds.indexOf(editingGroupId) : -1;
  const groupIds = at < 0 ? element.groupIds : element.groupIds.slice(0, at);
  return groupIds[groupIds.length - 1] ?? null;
};

const getEditing = (
  byId: Map<string, NonDeletedExcalidrawElement>,
  ids: ReadonlySet<string>,
  editingGroupId: string | null,
) =>
  editingGroupId &&
  ids.size &&
  [...ids].every((id) => byId.get(id)?.groupIds.includes(editingGroupId))
    ? editingGroupId
    : null;

/** the selectable elements of the group an element is selected with, or it */
const getMembers = (
  elements: Elements,
  element: NonDeletedExcalidrawElement | undefined,
  id: string,
  editingGroupId: string | null,
) => {
  const groupId = element && getOuterGroup(element, editingGroupId);
  return groupId
    ? elements
        .filter((each) => each.groupIds.includes(groupId) && isSelectable(each))
        .map((each) => each.id)
    : [id];
};

/**
 * A selection made group-aware, as the website selects: each element brings
 * its whole group (inside the group being edited). Editing a group ends once
 * something outside it is selected, or nothing.
 */
export const selectGroups = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const byId = arrayToMap(elements);
  const editing = getEditing(byId, selectedIds, editingGroupId);
  const ids = new Set(
    [...selectedIds].flatMap((id) =>
      getMembers(elements, byId.get(id), id, editing),
    ),
  );
  return { ids, editingGroupId: editing };
};

/** What is left once a tap took elements out: their groups go too. */
export const deselectGroups = (
  elements: Elements,
  before: ReadonlySet<string>,
  after: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const byId = arrayToMap(elements);
  const ids = new Set(after);
  for (const id of before) {
    if (!after.has(id)) {
      getMembers(elements, byId.get(id), id, editingGroupId).forEach((member) =>
        ids.delete(member),
      );
    }
  }
  return ids;
};

/** The group a double tap on this selected element edits, if any. */
export const getGroupToEdit = (
  element: NonDeletedExcalidrawElement,
  editingGroupId: string | null,
) => getOuterGroup(element, editingGroupId);

/** the selected elements and their labels */
const getSelected = (elements: Elements, selectedIds: ReadonlySet<string>) => {
  const map = arrayToMap(elements) as unknown as ElementsMap;
  return elements
    .filter(({ id }) => selectedIds.has(id))
    .flatMap((element) => {
      const label = getBoundTextElement(element, map);
      return label
        ? [element, label as NonDeletedExcalidrawElement]
        : [element];
    });
};

/** Whether the selection can become a group: 2 or more, not one already. */
export const canGroup = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const selected = elements.filter(({ id }) => selectedIds.has(id));
  if (selected.length < 2 || frameAndChildrenSelectedTogether(selected)) {
    return false;
  }
  const groupId = getOuterGroup(selected[0], editingGroupId);
  return !groupId || !selected.every((each) => each.groupIds.includes(groupId));
};

/**
 * The selection made one new group (inside the group being edited), on the
 * layer of its top element, as the website's "Group" does. What came from
 * different frames leaves them.
 */
export const groupSelected = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const ids = new Set(
    getRootElements(getSelected(elements, selectedIds)).map(({ id }) => id),
  );
  const groupId = randomId();
  return change(elements, selectedIds, (scene) => {
    const all = scene.getElementsIncludingDeleted();
    const grouped = all.filter(({ id }) => ids.has(id));
    if (new Set(grouped.map(({ frameId }) => frameId)).size > 1) {
      removeElementsFromFrame(grouped, scene.getNonDeletedElementsMap());
    }
    for (const element of grouped) {
      scene.mutateElement(element, {
        groupIds: addToGroup(element.groupIds, groupId, editingGroupId),
      });
    }
    // the same order inside, at the top one's place
    const last = all.lastIndexOf(grouped[grouped.length - 1]);
    syncMovedIndices(
      [
        ...all.slice(0, last).filter(({ id }) => !ids.has(id)),
        ...grouped,
        ...all.slice(last + 1),
      ],
      arrayToMap(grouped),
    );
  });
};

/** whether the selection holds groups to undo */
export const canUngroup = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) =>
  getSelectedGroupIds(getSelectionState(elements, selectedIds, editingGroupId))
    .length > 0;

/** The selected groups undone; what was in them stays selected. */
export const ungroupSelected = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const { selectedGroupIds } = getSelectionState(
    elements,
    selectedIds,
    editingGroupId,
  );
  return getSelected(elements, selectedIds).flatMap((element) => {
    const groupIds = removeFromSelectedGroups(
      element.groupIds,
      selectedGroupIds,
    );
    return groupIds.length === element.groupIds.length
      ? []
      : [newElementWith(element, { groupIds })];
  });
};
