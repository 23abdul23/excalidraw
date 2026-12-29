// O09: the website's frame commands (its actionFrame.ts, followed here).
import { arrayToMap } from "@excalidraw/common";
import {
  addElementsToFrame,
  boundsContainBounds,
  doBoundsIntersect,
  getCommonBounds,
  getElementBounds,
  getElementsInGroup,
  getElementsInNewFrame,
  getFrameChildren,
  isBoundToContainer,
  isFrameLikeElement,
  isImageElement,
  removeAllElementsFromFrame,
  Scene,
  syncMovedIndices,
} from "@excalidraw/element";

import { frameToElement } from "./frames";
import { change } from "./transform";

import type { Bounds } from "@excalidraw/common";
import type {
  ElementsMap,
  ExcalidrawElement,
  ExcalidrawFrameLikeElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];

/** the website's margin around a wrapped selection */
const FRAME_PADDING = 16;

/** the frame selected on its own, if any */
export const getSelectedFrame = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
) => {
  const selected = elements.filter(({ id }) => selectedIds.has(id));
  return selected.length === 1 && isFrameLikeElement(selected[0])
    ? selected[0]
    : null;
};

/** What is in the frame, labels aside: what "Select all in frame" selects. */
export const getFrameContents = (
  elements: Elements,
  frame: ExcalidrawFrameLikeElement,
) =>
  getFrameChildren(elements, frame.id)
    .filter((element) => !isBoundToContainer(element))
    .map(({ id }) => id);

/** Everything in the frame taken out of it, as "Remove all from frame". */
export const removeAllFromFrame = (
  elements: Elements,
  frame: ExcalidrawFrameLikeElement,
) =>
  change(elements, new Set(), (scene) =>
    removeAllElementsFromFrame(scene.getElementsIncludingDeleted(), frame),
  );

/**
 * The frame that "Remove frame" takes away: the one selected with its
 * selected children, or the one all of whose children are selected.
 */
export const getFrameToUnwrap = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
): ExcalidrawFrameLikeElement | null => {
  const map = arrayToMap(elements);
  const selected = elements.filter(
    (element) => selectedIds.has(element.id) && !isBoundToContainer(element),
  );
  const frames = selected.filter(isFrameLikeElement);
  if (frames.length > 1) {
    return null;
  }
  const frameId = frames[0]?.id ?? selected[0]?.frameId;
  const frame = frameId ? map.get(frameId) : null;
  if (!frame || !isFrameLikeElement(frame)) {
    return null;
  }
  const children = selected.filter(({ frameId }) => frameId === frame.id);
  if (children.length + frames.length !== selected.length) {
    return null;
  }
  return frames.length ||
    getFrameContents(elements, frame).length === children.length
    ? frame
    : null;
};

/** whether "Wrap in frame" is offered: a selection without frames */
export const canWrapInFrame = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
) =>
  selectedIds.size > 0 &&
  !elements.some(
    (element) => selectedIds.has(element.id) && isFrameLikeElement(element),
  );

const padBounds = ([x1, y1, x2, y2]: Bounds, padding: number) => ({
  x: x1 - padding,
  y: y1 - padding,
  width: x2 - x1 + padding * 2,
  height: y2 - y1 + padding * 2,
});

/**
 * A new frame around the selection, with what lies within it (reaching out
 * by no more than the padding), edge to edge around an image with drawing on
 * it. It goes in at its lowest child's place. Gives the frame and what it
 * changed of the rest.
 */
export const wrapInFrame = (
  elements: Elements,
  selectedIds: ReadonlySet<string>,
  editingGroupId: string | null,
) => {
  const copies = elements.map((element) => ({ ...element }));
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  const map = arrayToMap(copies) as unknown as ElementsMap;
  const selected = copies.filter(({ id }) => selectedIds.has(id));
  const bounds = getCommonBounds(selected, map);
  const isSelected = new Set<ExcalidrawElement>(selected);
  const framed = getElementsInNewFrame(
    copies,
    frameToElement(padBounds(bounds, FRAME_PADDING)),
    map,
  ).flatMap((element) => {
    if (isSelected.has(element as NonDeletedExcalidrawElement)) {
      return [];
    }
    // groups whole, if they reach the selection
    const group = element.groupIds.length
      ? getElementsInGroup(map, element.groupIds[element.groupIds.length - 1])
      : [element];
    return group.some((each) =>
      doBoundsIntersect(getElementBounds(each, map), bounds),
    )
      ? group
      : [];
  });
  const children = new Set<ExcalidrawElement>([...selected, ...framed]);
  const isImageFrame = selected.some(
    (element) =>
      isImageElement(element) &&
      boundsContainBounds(getElementBounds(element, map), bounds),
  );
  const frame = frameToElement(
    isImageFrame
      ? padBounds(bounds, 0)
      : padBounds(getCommonBounds([...children], map), FRAME_PADDING),
  );
  const scene = new Scene(copies, { skipValidation: true });
  // (a part of the group being edited leaves it)
  if (editingGroupId) {
    for (const element of getElementsInGroup(selected, editingGroupId)) {
      scene.mutateElement(element, {
        groupIds: element.groupIds.slice(
          0,
          element.groupIds.indexOf(editingGroupId),
        ),
      });
    }
  }
  const at = copies.findIndex((element) => children.has(element));
  const ordered = [...copies.slice(0, at), frame, ...copies.slice(at)];
  syncMovedIndices(ordered, arrayToMap([frame]));
  addElementsToFrame(
    ordered,
    copies.filter((element) => children.has(element)),
    frame,
  );
  return {
    frame,
    changed: copies.filter(
      ({ id, version }) => version !== versions.get(id),
    ) as NonDeletedExcalidrawElement[],
  };
};
