import { convertToExcalidrawElements } from "@excalidraw/element";
import { arrayToMap } from "@excalidraw/common";
import { describe, expect, it, vi } from "vitest";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { snapToGrid } = await import("./grid");
const { getSnapTargets, snapMove } = await import("./snapping");

const elements = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
    { type: "rectangle", id: "b", x: 300, y: 205, width: 100, height: 100 },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];
const [a] = elements;
const view = { x: 0, y: 0, width: 1000, height: 1000, scale: 1 };
const frame = [0, 0, 100, 100, 0] as [number, number, number, number, number];

describe("snapToGrid", () => {
  it("rounds to the grid, or keeps the value without one", () => {
    expect(snapToGrid(29, 20)).toBe(20);
    expect(snapToGrid(31, 20)).toBe(40);
    expect(snapToGrid(-31, 20)).toBe(-40);
    expect(snapToGrid(31, 0)).toBe(31);
  });
});

describe("snapMove", () => {
  it("moves the top left corner of the selection onto the grid", () => {
    const { point, lines } = snapMove(
      "move",
      { x: 50, y: 50 },
      [3, 7, 103, 107, 0],
      50 + 25,
      50 + 52,
      20,
      null,
      1,
    );
    // 3 + 25 -> 20, 7 + 52 -> 60
    expect(point).toEqual({ x: 50 + 17, y: 50 + 53 });
    expect(lines).toEqual([]);
  });

  it("snaps a resize's pen to the grid, never a turn", () => {
    expect(
      snapMove("se", { x: 100, y: 100 }, frame, 133, 151, 20, null, 1).point,
    ).toEqual({ x: 140, y: 160 });
    expect(
      snapMove("rotation", { x: 50, y: -20 }, frame, 133, 151, 20, null, 1)
        .point,
    ).toEqual({ x: 133, y: 151 });
  });

  it("snaps to the corners and centres of other elements first", () => {
    const targets = getSnapTargets(
      elements,
      [a],
      new Set(["a"]),
      arrayToMap(elements),
      view,
    );
    // a's left edge goes 296 across: 4 from b's left (300); its top 3 from 205
    const { point, lines } = snapMove(
      "move",
      { x: 50, y: 50 },
      frame,
      50 + 296,
      50 + 202,
      20,
      targets,
      1,
    );
    expect(point).toEqual({ x: 50 + 300, y: 50 + 205 });
    expect(lines.length).toBeGreaterThan(0);
    // farther than 8 pixels (at 100%), the grid takes over
    expect(
      snapMove(
        "move",
        { x: 50, y: 50 },
        frame,
        50 + 262,
        50 + 2,
        20,
        targets,
        1,
      ).point,
    ).toEqual({ x: 50 + 260, y: 50 });
  });

  it("leaves the move as it is with neither", () => {
    expect(
      snapMove("move", { x: 0, y: 0 }, frame, 13, 17, 0, null, 1).point,
    ).toEqual({ x: 13, y: 17 });
  });
});
