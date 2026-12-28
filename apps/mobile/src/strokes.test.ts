import { getFreedrawOutlinePoints } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getBrushWidth, isErased, strokeToElement } from "./strokes";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

const line = Array.from({ length: 50 }, (_, i) => [100 + 4 * i, 200, 0.4]);

const getOutlineHeight = (element: ExcalidrawFreeDrawElement) => {
  const ys = getFreedrawOutlinePoints(element).map((point) => point[1]);
  return Math.max(...ys) - Math.min(...ys);
};

describe("strokeToElement", () => {
  it("keeps every point and its pressure, relative to the first", () => {
    const element = strokeToElement(
      [10, 20, 0.1, 13, 24, 0.2, 13, 24, 1],
      false,
    );
    expect(element).toMatchObject({
      type: "freedraw",
      x: 10,
      y: 20,
      width: 3,
      height: 4,
      points: [
        [0, 0],
        [3, 4],
        [3, 4],
      ],
      pressures: [0.1, 0.2, 1],
      simulatePressure: false,
      strokeOptions: { variability: "constant" },
    });
  });

  it("draws a dot, also one with several points", () => {
    for (const stroke of [
      [5, 5, 0.5],
      [5, 5, 0.5, 5, 5, 0.6, 5, 5, 0.1],
    ]) {
      const height = getOutlineHeight(strokeToElement(stroke, false));
      expect(height).toBeCloseTo(getBrushWidth(false), 1);
    }
  });
});

describe("getBrushWidth", () => {
  it("is the width that the engine draws with constant width", () => {
    const element = strokeToElement(line.flat(), false);
    expect(getOutlineHeight(element)).toBeCloseTo(getBrushWidth(false), 1);
  });

  it("is close to it for a pen pressed at half its range", () => {
    const stroke = line.flatMap(([x, y]) => [x, y, 0.5]);
    const height = getOutlineHeight(strokeToElement(stroke, true));
    expect(Math.abs(height - getBrushWidth(true))).toBeLessThan(0.5);
  });
});

describe("isErased", () => {
  const element = strokeToElement(line.flat(), false);

  it("is true where the eraser crosses the stroke", () => {
    expect(isErased(element, [200, 150, 1, 200, 195, 1])).toBe(true);
  });

  it("is false next to it", () => {
    expect(isErased(element, [200, 150, 1, 200, 180, 1])).toBe(false);
  });
});
