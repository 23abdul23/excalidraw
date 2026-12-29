import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { arrowToElement } from "./arrows";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

const shapes = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
    { type: "ellipse", id: "b", x: 300, y: 0, width: 100, height: 100 },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

describe("arrowToElement", () => {
  it("makes an arrow in the website's default style", () => {
    const { arrow, changed } = arrowToElement(
      { points: [500, 500, 600, 550, 700, 500], isClosed: false },
      "#e03131",
      shapes,
      1,
    );
    expect(arrow).toMatchObject({
      type: "arrow",
      x: 500,
      y: 500,
      width: 200,
      height: 50,
      strokeColor: "#e03131",
      endArrowhead: "arrow",
      startArrowhead: null,
      startBinding: null,
      endBinding: null,
    });
    expect(arrow.roundness).not.toBeNull();
    expect(changed).toEqual([]);
  });

  it("R04: has a head at each end as a double arrow", () => {
    const { arrow } = arrowToElement(
      { points: [500, 500, 700, 500], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
      true,
    );
    expect(arrow).toMatchObject({
      startArrowhead: "arrow",
      endArrowhead: "arrow",
    });
  });

  it("binds its ends to the shapes they are on, which list it", () => {
    const { arrow, changed } = arrowToElement(
      { points: [50, 50, 350, 50], isClosed: false },
      "#000",
      shapes,
      1,
    );
    expect(arrow).toMatchObject({
      startBinding: { elementId: "a" },
      endBinding: { elementId: "b" },
    });
    expect(changed.map(({ id }) => id).sort()).toEqual(["a", "b"]);
    for (const shape of changed) {
      expect(shape.boundElements).toEqual([{ id: arrow.id, type: "arrow" }]);
    }
    // (the shown elements stay as they were)
    expect(shapes[0].boundElements).toBeNull();
  });

  it("binds an end near a shape's edge", () => {
    const { arrow } = arrowToElement(
      { points: [500, 50, 104, 50], isClosed: false },
      "#000",
      shapes,
      1,
    );
    expect(arrow).toMatchObject({
      startBinding: null,
      endBinding: { elementId: "a" },
    });
  });
});
