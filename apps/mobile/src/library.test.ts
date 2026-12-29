import { describe, expect, it } from "vitest";

import { getCommonBounds, newElement } from "@excalidraw/element";

import type {
  NonDeletedExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";

import {
  getShownElements,
  importLibrary,
  mergeLibrary,
  moveItem,
  parseLibrary,
  placeItem,
  serializeLibrary,
  toLibraryItem,
} from "./library";

import type { LibraryItem } from "./storage/notes";

const box = (id: string, x: number, groupIds: string[] = []) => ({
  ...newElement({ type: "rectangle", x, y: 0, width: 10, height: 10 }),
  id,
  groupIds,
});

describe("library files", () => {
  it("reads the website's versions, keeping what the app doesn't know", () => {
    const future = { id: "f", type: "future-thing", magic: 1 };
    const items = parseLibrary({
      type: "excalidrawlib",
      version: 2,
      libraryItems: [
        {
          id: "a",
          status: "published",
          name: "Boxes",
          elements: [box("b1", 0), future],
        },
        { id: "empty", elements: [] },
        "nonsense",
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "a",
      name: "Boxes",
      status: "published",
    });
    expect(items[0].elements[1]).toEqual(future);
    // (only what the app knows is placed)
    expect(getShownElements(items[0]).map(({ id }) => id)).toEqual(["b1"]);

    const old = parseLibrary({
      type: "excalidrawlib",
      library: [[box("b2", 0)]],
    });
    expect(old).toHaveLength(1);
    expect(old[0]).toMatchObject({ status: "unpublished" });
    expect(old[0].id).toBeTruthy();
  });

  it("writes the website's format, which reads back the same", () => {
    const items = [
      toLibraryItem([box("b1", 0)]),
      toLibraryItem([box("b2", 5)]),
    ];
    const data = JSON.parse(serializeLibrary(items));
    expect(data).toMatchObject({ type: "excalidrawlib", version: 2 });
    expect(parseLibrary(data)).toEqual(items);
  });
});

describe("the list", () => {
  const a = toLibraryItem([box("b1", 0)]);
  const b = toLibraryItem([box("b2", 0)]);

  it("adds new items first, without those it has", () => {
    const copyOfA = { ...a, id: "other" };
    expect(mergeLibrary([a], [b, a, copyOfA])).toEqual({
      items: [b, a],
      addedCount: 1,
    });
  });

  it("moves items", () => {
    expect(moveItem([a, b], b.id, -1)).toEqual([b, a]);
    expect(moveItem([a, b], b.id, 1)).toEqual([a, b]);
  });

  it("imports into a store, saving only when something is new", async () => {
    let saved: readonly LibraryItem[] = [a];
    let saves = 0;
    const store = {
      getLibrary: async () => [...saved],
      saveLibrary: async (items: readonly LibraryItem[]) => {
        saved = items;
        saves++;
      },
    };
    const file = JSON.parse(serializeLibrary([a, b]));
    expect(await importLibrary(store, file)).toBe(1);
    expect(saved.map(({ id }) => id)).toEqual([b.id, a.id]);
    expect(await importLibrary(store, file)).toBe(0);
    expect(saves).toBe(1);
  });
});

describe("placeItem", () => {
  it("places copies with new ids and groups, centred, above the top", () => {
    const item = toLibraryItem([box("b1", 0, ["g"]), box("b2", 30, ["g"])]);
    const top = {
      ...box("top", 0),
      index: "a5",
    } as unknown as OrderedExcalidrawElement;
    const placed = placeItem(item, { x: 500, y: 300 }, top);
    expect(placed).toHaveLength(2);
    expect(placed.map(({ id }) => id)).not.toContain("b1");
    const [group] = placed[0].groupIds;
    expect(group).not.toBe("g");
    expect(placed[1].groupIds).toEqual([group]);
    const [minX, minY, maxX, maxY] = getCommonBounds(
      placed as NonDeletedExcalidrawElement[],
    );
    expect([(minX + maxX) / 2, (minY + maxY) / 2]).toEqual([500, 300]);
    expect(placed.every(({ index }) => index! > "a5")).toBe(true);
    expect(placed[0].index! < placed[1].index!).toBe(true);
    // (the item itself stays as it is)
    expect(item.elements[0]).toMatchObject({ id: "b1", x: 0 });
  });
});
