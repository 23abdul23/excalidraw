import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { arrowToElement } from "./arrows";
import {
  getSelectedArrowheads,
  getSelectedArrowType,
  setArrowhead,
  setArrowType,
  swapArrowheads,
} from "./arrowStyle";

import type {
  ExcalidrawArrowElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

const shapes = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
    { type: "rectangle", id: "b", x: 300, y: 200, width: 100, height: 100 },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

/** an arrow from a to b, and the shapes that list it */
const make = () => {
  const { arrow, changed } = arrowToElement(
    { points: [50, 50, 350, 250], isClosed: false },
    "#1e1e1e",
    shapes,
    1,
  );
  const byId = new Map(changed.map((element) => [element.id, element]));
  return [...shapes.map((shape) => byId.get(shape.id) ?? shape), arrow];
};

const ids = (elements: NonDeletedExcalidrawElement[]) =>
  new Set([elements[2].id]);

describe("arrow type", () => {
  it("makes a bound arrow elbowed, then sharp, still bound", () => {
    const elements = make();
    expect(getSelectedArrowType([elements[2]])).toBe("round");
    const [elbow] = setArrowType(elements, ids(elements), "elbow", 1);
    expect(elbow).toMatchObject({ elbowed: true, roundness: null });
    expect((elbow as ExcalidrawArrowElement).startBinding?.elementId).toBe("a");
    expect((elbow as ExcalidrawArrowElement).endBinding?.elementId).toBe("b");
    // an elbow route: each segment straight across or down
    const { points } = elbow as ExcalidrawArrowElement;
    for (let i = 1; i < points.length; i++) {
      const [dx, dy] = [
        points[i][0] - points[i - 1][0],
        points[i][1] - points[i - 1][1],
      ];
      expect(Math.min(Math.abs(dx), Math.abs(dy))).toBeCloseTo(0);
    }
    const next = elements.map((element) =>
      element.id === elbow.id ? elbow : element,
    );
    const [sharp] = setArrowType(next, ids(next), "sharp", 1);
    expect(sharp).toMatchObject({ elbowed: false, roundness: null });
    expect((sharp as ExcalidrawArrowElement).points).toHaveLength(2);
    expect((sharp as ExcalidrawArrowElement).endBinding?.elementId).toBe("b");
    expect(getSelectedArrowType([sharp])).toBe("sharp");
  });

  it("changes nothing of the type it already is", () => {
    const elements = make();
    expect(setArrowType(elements, ids(elements), "round", 1)).toEqual([]);
  });
});

describe("arrowheads", () => {
  it("sets one end's head, and swaps them", () => {
    const elements = make();
    const [withStart] = setArrowhead(
      elements,
      ids(elements),
      "start",
      "circle",
    );
    expect(getSelectedArrowheads([withStart])).toEqual({
      start: "circle",
      end: "arrow",
    });
    const [swapped] = swapArrowheads([withStart], new Set([withStart.id]));
    expect(swapped).toMatchObject({
      startArrowhead: "arrow",
      endArrowhead: "circle",
    });
    expect(
      setArrowhead([swapped], new Set([swapped.id]), "end", "circle"),
    ).toEqual([]);
  });
});
