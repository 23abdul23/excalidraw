import { arrayToMap } from "@excalidraw/common";
import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it, vi } from "vitest";

import { arrowToElement } from "./arrows";
import { setArrowType } from "./arrowStyle";
import {
  addPoint,
  deletePoint,
  getEditableLine,
  getLineKnobs,
  moveSegment,
  movePoint,
} from "./pointEdit";

import type {
  ExcalidrawArrowElement,
  ExcalidrawElbowArrowElement,
  ExcalidrawLinearElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { getLineKnobAt } = await import("./render/drawLineKnobs");

const line = convertToExcalidrawElements(
  [
    {
      type: "line",
      id: "l",
      x: 100,
      y: 100,
      points: [
        [0, 0],
        [100, 0],
        [100, 100],
      ],
    } as never,
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

const points = (elements: NonDeletedExcalidrawElement[]) => {
  const el = elements[0] as ExcalidrawLinearElement;
  return el.points.map(([x, y]) => [el.x + x, el.y + y]);
};

describe("R05 edit points", () => {
  it("shows the points and the segments' middles", () => {
    const knobs = getLineKnobs(getEditableLine(line)!, arrayToMap(line));
    expect(knobs.points).toEqual([100, 100, 200, 100, 200, 200]);
    expect(knobs.mids).toEqual([150, 100, 200, 150]);
    expect(getLineKnobAt(knobs, 203, 198, 1)).toEqual({
      kind: "point",
      index: 2,
    });
    expect(getLineKnobAt(knobs, 150, 104, 1)).toEqual({
      kind: "mid",
      index: 1,
    });
    expect(getLineKnobAt(knobs, 150, 150, 1)).toBe(null);
  });

  it("moves, adds and deletes points", () => {
    const moved = movePoint(line, "l", 0, { x: 50, y: 120 }, 1);
    expect(points(moved)).toEqual([
      [50, 120],
      [200, 100],
      [200, 200],
    ]);
    const added = addPoint(line, "l", 1, { x: 150, y: 80 });
    expect(points(added)).toEqual([
      [100, 100],
      [150, 80],
      [200, 100],
      [200, 200],
    ]);
    const deleted = deletePoint(line, "l", 1);
    expect(points(deleted)).toEqual([
      [100, 100],
      [200, 200],
    ]);
    // a line keeps two points
    expect(deletePoint(deleted, "l", 0)).toEqual([]);
  });

  it("binds an arrow's end moved onto a shape", () => {
    const shapes = convertToExcalidrawElements(
      [{ type: "rectangle", id: "r", x: 300, y: 0, width: 100, height: 100 }],
      { regenerateIds: false },
    ) as NonDeletedExcalidrawElement[];
    const { arrow } = arrowToElement(
      { points: [0, 50, 200, 50], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
    );
    const elements = [...shapes, arrow];
    const changed = movePoint(elements, arrow.id, 1, { x: 350, y: 50 }, 1);
    const moved = changed.find(
      ({ id }) => id === arrow.id,
    ) as ExcalidrawArrowElement;
    expect(moved.endBinding?.elementId).toBe("r");
    expect(changed.map(({ id }) => id)).toContain("r");
  });
});

describe("R06 elbow segments", () => {
  it("moves the middle segment of an elbow arrow", () => {
    const shapes = convertToExcalidrawElements(
      [
        { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
        { type: "rectangle", id: "b", x: 300, y: 300, width: 100, height: 100 },
      ],
      { regenerateIds: false },
    ) as NonDeletedExcalidrawElement[];
    const { arrow, changed } = arrowToElement(
      { points: [50, 50, 350, 350], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
    );
    const byId = new Map(changed.map((element) => [element.id, element]));
    let elements = [...shapes.map((s) => byId.get(s.id) ?? s), arrow];
    const [elbow] = setArrowType(elements, new Set([arrow.id]), "elbow", 1);
    elements = elements.map((e) => (e.id === elbow.id ? elbow : e));
    const knobs = getLineKnobs(
      elbow as ExcalidrawArrowElement & { isDeleted: false },
      arrayToMap(elements),
    );
    expect(knobs.isElbow).toBe(true);
    expect(knobs.points).toHaveLength(4);
    const { points } = elbow as ExcalidrawArrowElement;
    expect(points.length).toBeGreaterThanOrEqual(3);
    // the middle segment, moved across
    const segment = Math.floor(points.length / 2);
    const [mx, my] = [
      knobs.mids[2 * (segment - 1)],
      knobs.mids[2 * (segment - 1) + 1],
    ];
    const [after] = moveSegment(elements, elbow.id, segment, {
      x: mx + 40,
      y: my + 40,
    }) as ExcalidrawElbowArrowElement[];
    expect(after.fixedSegments).toHaveLength(1);
    expect(after.points).not.toEqual(points);
  });
});
