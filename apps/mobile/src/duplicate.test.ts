import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { duplicateSelected } from "./duplicate";

import type {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () => {
  const elements = convertToExcalidrawElements(
    [
      {
        type: "rectangle",
        id: "a",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        groupIds: ["g"],
      },
      {
        type: "rectangle",
        id: "b",
        x: 200,
        y: 0,
        width: 100,
        height: 100,
        groupIds: ["g"],
      },
      { type: "ellipse", id: "c", x: 500, y: 0, width: 100, height: 40 },
      { type: "text", id: "t", x: 0, y: 300, text: "1. buy milk" },
    ] as never,
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];
  syncInvalidIndices(elements);
  return elements;
};

describe("duplicateSelected", () => {
  it("copies above the originals, moved, in a new group of their own", () => {
    const elements = make();
    const { added, changed, selectedIds } = duplicateSelected(
      elements,
      new Set(["a", "b"]),
      null,
    );
    expect(added).toHaveLength(2);
    expect(changed).toEqual([]);
    expect(added.map(({ x, y }) => [x, y])).toEqual([
      [10, 10],
      [210, 10],
    ]);
    const [groupId] = added[0].groupIds;
    expect(groupId).not.toBe("g");
    expect(added[1].groupIds).toEqual([groupId]);
    expect(selectedIds).toEqual(added.map(({ id }) => id));
    // between b and c
    const c = elements.find(({ id }) => id === "c")!;
    const b = elements.find(({ id }) => id === "b")!;
    for (const { index } of added) {
      expect(index! > b.index! && index! < c.index!).toBe(true);
    }
  });

  it("counts a list item on (X09)", () => {
    const elements = make();
    const { added } = duplicateSelected(elements, new Set(["t"]), null, 0, 50);
    expect((added[0] as ExcalidrawTextElement).text).toBe("2. buy milk");
    expect(added[0].y).toBe(350);
  });
});
