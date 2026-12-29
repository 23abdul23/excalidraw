import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { flipSelected } from "./flip";

import type {
  ExcalidrawLinearElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () =>
  convertToExcalidrawElements(
    [
      { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
      { type: "ellipse", id: "b", x: 300, y: 0, width: 100, height: 50 },
      {
        type: "line",
        id: "line",
        x: 0,
        y: 200,
        width: 100,
        height: 50,
        points: [
          [0, 0],
          [100, 50],
        ],
      },
    ] as never,
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];

describe("flipSelected", () => {
  it("mirrors the selection around its centre", () => {
    const elements = make();
    const flipped = new Map(
      flipSelected(elements, new Set(["a", "b"]), "horizontal", 1).map(
        (element) => [element.id, element],
      ),
    );
    // the box 0..400 stays; a and b swap sides
    expect(flipped.get("a")?.x).toBeCloseTo(300);
    expect(flipped.get("b")?.x).toBeCloseTo(0);
    expect(flipped.has("line")).toBe(false);
  });

  it("turns a line's slope over", () => {
    const elements = make();
    const [line] = flipSelected(elements, new Set(["line"]), "vertical", 1);
    const { points } = line as ExcalidrawLinearElement;
    // it went down to the right, now up
    expect(points[1][1] - points[0][1]).toBeCloseTo(-50);
    expect(line.y).toBeCloseTo(250);
  });
});
