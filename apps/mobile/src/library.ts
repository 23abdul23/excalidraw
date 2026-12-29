// B01, B02: the personal library, in the website's `.excalidrawlib` format.
import {
  arrayToMap,
  EXPORT_DATA_TYPES,
  randomId,
  VERSIONS,
} from "@excalidraw/common";
import {
  duplicateElements,
  getCommonBounds,
  syncMovedIndices,
} from "@excalidraw/element";

import { restoreElement } from "excalidraw-restore";

import type {
  ElementsMap,
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

import { EXPORT_SOURCE } from "./excalidrawFile";

import type { LibraryItem, StoredElement } from "./storage/notes";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The items of a library file, as the website's `restoreLibraryItems` reads
 * them (version 1 was lists of elements), but kept as they are: elements of
 * types the app doesn't know too. Items without elements are left out.
 */
export const parseLibrary = (data: Record<string, unknown>): LibraryItem[] => {
  const items = Array.isArray(data.libraryItems)
    ? data.libraryItems
    : // (version 1)
    Array.isArray(data.library)
    ? data.library
    : [];
  return items.flatMap((item: unknown): LibraryItem[] => {
    const fields = Array.isArray(item) ? { elements: item } : item;
    if (!isObject(fields) || !Array.isArray(fields.elements)) {
      return [];
    }
    const elements = fields.elements.filter(isObject);
    return elements.length
      ? [
          {
            ...fields,
            id:
              typeof fields.id === "string" && fields.id
                ? fields.id
                : randomId(),
            status: fields.status ?? "unpublished",
            created: fields.created ?? Date.now(),
            elements,
          },
        ]
      : [];
  });
};

/** The website's `serializeLibraryAsJSON`. */
export const serializeLibrary = (items: readonly LibraryItem[]) =>
  JSON.stringify(
    {
      type: EXPORT_DATA_TYPES.excalidrawLibrary,
      version: VERSIONS.excalidrawLibrary,
      source: EXPORT_SOURCE,
      libraryItems: items,
    },
    null,
    2,
  );

const toKey = (item: LibraryItem) => JSON.stringify(item.elements);

/** New items first, as the website's `mergeLibraryItems`; those already
 * there (the same id or the same elements) are left out. */
export const mergeLibrary = (
  items: readonly LibraryItem[],
  added: readonly LibraryItem[],
) => {
  const ids = new Set(items.map(({ id }) => id));
  const keys = new Set(items.map(toKey));
  const fresh = added.filter(
    (item) => !ids.has(item.id) && !keys.has(toKey(item)),
  );
  return { items: [...fresh, ...items], addedCount: fresh.length };
};

/** a new item of these elements, as saved */
export const toLibraryItem = (
  elements: readonly StoredElement[],
): LibraryItem => ({
  id: randomId(),
  status: "unpublished",
  created: Date.now(),
  elements,
});

/** a copy of the list with the item moved by `step` */
export const moveItem = (
  items: readonly LibraryItem[],
  id: string,
  step: -1 | 1,
) => {
  const at = items.findIndex((item) => item.id === id);
  const to = at + step;
  if (at < 0 || to < 0 || to >= items.length) {
    return [...items];
  }
  const moved = [...items];
  [moved[at], moved[to]] = [moved[to], moved[at]];
  return moved;
};

/** the item's elements as they are shown; unknown types are left out */
export const getShownElements = (
  item: LibraryItem,
): NonDeletedExcalidrawElement[] => {
  const elements = item.elements as unknown as ExcalidrawElement[];
  const map = arrayToMap(elements) as unknown as ElementsMap;
  return elements.flatMap((element) => {
    const shown = !element.isDeleted && restoreElement(element, map, null);
    return shown ? [shown as NonDeletedExcalidrawElement] : [];
  });
};

/**
 * Copies of the item, with new ids and groups (the website's
 * `duplicateElements`), centred on `center`, above `top`: ready for
 * `NoteEditor.addAll`.
 */
export const placeItem = (
  item: LibraryItem,
  center: { x: number; y: number },
  top: OrderedExcalidrawElement | undefined,
) => {
  const shown = getShownElements(item);
  if (!shown.length) {
    return [];
  }
  const [minX, minY, maxX, maxY] = getCommonBounds(shown);
  const dx = center.x - (minX + maxX) / 2;
  const dy = center.y - (minY + maxY) / 2;
  const { duplicatedElements } = duplicateElements({
    type: "everything",
    elements: shown,
    randomizeSeed: true,
    overrides: ({ origElement }) => ({
      x: origElement.x + dx,
      y: origElement.y + dy,
    }),
  });
  const placed = duplicatedElements as OrderedExcalidrawElement[];
  syncMovedIndices(top ? [top, ...placed] : placed, arrayToMap(placed));
  return placed;
};

/** where the library is kept: the notes' database */
export type LibraryStore = {
  getLibrary: () => Promise<LibraryItem[]>;
  saveLibrary: (items: readonly LibraryItem[]) => Promise<void>;
};

/** B02: adds a library file's new items; resolves to how many */
export const importLibrary = async (
  store: LibraryStore,
  data: Record<string, unknown>,
) => {
  const { items, addedCount } = mergeLibrary(
    await store.getLibrary(),
    parseLibrary(data),
  );
  if (addedCount) {
    await store.saveLibrary(items);
  }
  return addedCount;
};

export const toAddedMessage = (count: number) =>
  count === 0
    ? "These items are in the library already"
    : count === 1
    ? "1 item added to the library"
    : `${count} items added to the library`;
