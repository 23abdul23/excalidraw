// O05: lock and unlock, as the website does.
import { arrayToMap } from "@excalidraw/common";
import { getBoundTextElement, newElementWith } from "@excalidraw/element";

import { getElementAt } from "./hitTest";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { HitOptions } from "./hitTest";

type Elements = readonly NonDeletedExcalidrawElement[];

/**
 * These elements with their labels, locked or unlocked. Shortcut: locking
 * several doesn't group them as the website does (its group of a locked
 * selection lives in its app state, which notes don't keep).
 */
export const setLocked = (
  elements: Elements,
  ids: ReadonlySet<string>,
  locked: boolean,
) => {
  const map = arrayToMap(elements) as unknown as ElementsMap;
  return elements
    .filter(({ id }) => ids.has(id))
    .flatMap((element) => {
      const label = getBoundTextElement(element, map);
      return label ? [element, label] : [element];
    })
    .filter((element) => element.locked !== locked)
    .map((element) => newElementWith(element, { locked }));
};

/**
 * The locked element at a point (the top one), with the rest of its locked
 * group: what a long press there unlocks. Empty if there is none.
 */
export const getLockedAt = (
  elements: Elements,
  point: { x: number; y: number },
  options: HitOptions,
): Set<string> => {
  const locked = elements.filter(({ locked }) => locked);
  const hit = getElementAt(
    locked.map((element) => ({ ...element, locked: false })),
    point,
    options,
  );
  const groupId = hit?.groupIds[hit.groupIds.length - 1];
  return new Set(
    hit
      ? groupId
        ? locked
            .filter(({ groupIds }) => groupIds.includes(groupId))
            .map(({ id }) => id)
        : [hit.id]
      : [],
  );
};
