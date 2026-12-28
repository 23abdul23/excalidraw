import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getSelectionBox, select } from "./selection";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

const elements = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
    { type: "ellipse", id: "b", x: 200, y: 0, width: 100, height: 100 },
    {
      type: "diamond",
      id: "locked",
      x: 400,
      y: 0,
      width: 100,
      height: 100,
      locked: true,
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

const run = (
  start: { x: number; y: number },
  end = start,
  { selected = [] as string[], isAdding = false, zoom = 1 } = {},
) => [
  ...select(elements, start, end, {
    zoom,
    isFinger: false,
    selectedIds: new Set(selected),
    isAdding,
  }),
];

describe("select", () => {
  it("selects what a tap hits, or nothing", () => {
    expect(run({ x: 0, y: 50 })).toEqual(["a"]);
    expect(run({ x: 0, y: 50 }, { x: 5, y: 52 })).toEqual(["a"]);
    expect(run({ x: 150, y: 50 }, undefined, { selected: ["a"] })).toEqual([]);
  });

  it("adds and removes with a tap while adding", () => {
    expect(
      run({ x: 200, y: 50 }, undefined, { selected: ["a"], isAdding: true }),
    ).toEqual(["a", "b"]);
    expect(
      run({ x: 0, y: 50 }, undefined, { selected: ["a", "b"], isAdding: true }),
    ).toEqual(["b"]);
    expect(
      run({ x: 150, y: 50 }, undefined, { selected: ["a"], isAdding: true }),
    ).toEqual(["a"]);
  });

  it("selects what is wholly inside a box, never locked elements", () => {
    expect(run({ x: -10, y: -10 }, { x: 600, y: 110 })).toEqual(["a", "b"]);
    expect(run({ x: -10, y: -10 }, { x: 250, y: 110 })).toEqual(["a"]);
    // drawn the other way round
    expect(run({ x: 310, y: 110 }, { x: 190, y: -10 })).toEqual(["b"]);
    expect(
      run(
        { x: 190, y: -10 },
        { x: 310, y: 110 },
        {
          selected: ["a"],
          isAdding: true,
        },
      ),
    ).toEqual(["a", "b"]);
  });

  it("takes a short movement for a tap, measured on the screen", () => {
    // 8 page units is a box at 2x, a tap at 1x
    expect(run({ x: 0, y: 50 }, { x: 8, y: 50 }, { zoom: 2 })).toEqual([]);
    expect(run({ x: 0, y: 50 }, { x: 8, y: 50 })).toEqual(["a"]);
  });

  it("gives the unturned box and the angle", () => {
    const turned = { ...elements[0], angle: 1 } as NonDeletedExcalidrawElement;
    expect(
      getSelectionBox(turned, new Map() as unknown as ElementsMap),
    ).toEqual([0, 0, 100, 100, 1]);
  });
});
