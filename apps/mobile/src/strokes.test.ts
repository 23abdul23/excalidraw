import { getFreedrawOutlinePoints } from "@excalidraw/element";
import {
  distanceToLineSegment,
  lineSegment,
  pointFrom,
} from "@excalidraw/math";
import { describe, expect, it } from "vitest";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

import { generateStrokes } from "./generatedPage";
import {
  getBrushWidth,
  getErasedStrokes,
  strokeToElement,
  thinStroke,
} from "./strokes";

const line = Array.from({ length: 50 }, (_, i) => [100 + 4 * i, 200, 0.4]);

const getOutlineHeight = (element: ExcalidrawFreeDrawElement) => {
  const ys = getFreedrawOutlinePoints(element).map((point) => point[1]);
  return Math.max(...ys) - Math.min(...ys);
};

describe("strokeToElement", () => {
  it("has the color and width of the pen", () => {
    const pen = { color: "#e03131", width: 2 };
    expect(strokeToElement(line.flat(), false, pen)).toMatchObject({
      strokeColor: "#e03131",
      strokeWidth: 2,
    });
  });

  it("keeps the points and their pressure, relative to the first", () => {
    const element = strokeToElement(
      [10.001, 20, 0.10000000149, 13.004, 24, 0.2, 13, 34.123, 1],
      false,
    );
    expect(element).toMatchObject({
      type: "freedraw",
      x: 10,
      y: 20,
      width: 3,
      height: 14.12,
      points: [
        [0, 0],
        [3, 4],
        [3, 14.12],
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
      expect(height).toBeCloseTo(getBrushWidth(1, false), 1);
    }
  });
});

describe("thinStroke", () => {
  // handwriting at 240 points per second, with the noise of a real pen
  const makeHandwriting = (speed: number) =>
    Array.from({ length: 300 }, (_, i) => {
      const t = i * speed;
      const noise = () => 0.05 * (Math.random() - 0.5);
      return [
        50 + 3 * t + 5 * Math.sin(1.3 * t) + noise(),
        80 + 8 * Math.sin(1.7 * t) + 4 * Math.sin(4 * t) + noise(),
        0.4 + 0.3 * Math.sin(2 * t),
      ];
    }).flat();

  const isInside = ([x, y]: number[], outline: number[][]) => {
    let turns = 0;
    outline.forEach(([x1, y1], i) => {
      const [x2, y2] = outline[(i + 1) % outline.length];
      const side = (x2 - x1) * (y - y1) - (x - x1) * (y2 - y1);
      if (y1 <= y && y2 > y && side > 0) {
        turns++;
      } else if (y1 > y && y2 <= y && side < 0) {
        turns--;
      }
    });
    return turns !== 0;
  };

  /** how far the ink of one outline goes beyond the other */
  const getExcess = (outline: number[][], other: number[][]) =>
    Math.max(
      ...outline.map((point) =>
        isInside(point, other)
          ? 0
          : Math.min(
              ...other.map((start, i) =>
                distanceToLineSegment(
                  pointFrom<LocalPoint>(point[0], point[1]),
                  lineSegment(
                    pointFrom<LocalPoint>(start[0], start[1]),
                    pointFrom<LocalPoint>(
                      other[(i + 1) % other.length][0],
                      other[(i + 1) % other.length][1],
                    ),
                  ),
                ),
              ),
            ),
      ),
    );

  it("doesn't visibly change the line", () => {
    for (const speed of [0.02, 0.05, 0.1, 0.3]) {
      const stroke = makeHandwriting(speed);
      const element = strokeToElement(stroke, false);
      const outline = getFreedrawOutlinePoints(element);
      const full = getFreedrawOutlinePoints({
        ...element,
        points: Array.from({ length: stroke.length / 3 }, (_, i) =>
          pointFrom<LocalPoint>(
            stroke[3 * i] - element.x,
            stroke[3 * i + 1] - element.y,
          ),
        ),
      });
      // the line is 2.8 wide
      expect(getExcess(outline, full)).toBeLessThan(0.4);
      expect(getExcess(full, outline)).toBeLessThan(0.4);
      expect(element.pressures.length).toBe(element.points.length);
    }
  });

  it("leaves out most points of a slow pen", () => {
    const stroke = makeHandwriting(0.02);
    expect(thinStroke(stroke).length).toBeLessThan(stroke.length / 2);
  });

  it("keeps the ends, a turn, and a change of the pressure", () => {
    const stroke = [
      ...line.map(([x, y], i) => [x, y, i === 20 ? 0.9 : 0.4]),
      ...[...line].reverse(),
    ].flat();
    const thin = thinStroke(stroke);
    expect(thin.slice(0, 3)).toEqual([100, 200, 0.4]);
    expect(thin.slice(-3)).toEqual([100, 200, 0.4]);
    expect(thin).toContain(296);
    expect(thin).toContain(0.9);
  });

  it("is fast for a pen that rests", () => {
    const start = performance.now();
    const thin = thinStroke(Array.from({ length: 30_000 }, () => 0.5));
    expect(thin.length).toBeLessThan(1000);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("getBrushWidth", () => {
  it("is the width that the engine draws with constant width", () => {
    const element = strokeToElement(line.flat(), false);
    expect(getOutlineHeight(element)).toBeCloseTo(getBrushWidth(1, false), 1);
  });

  it("is close to it for a pen pressed at half its range", () => {
    const stroke = line.flatMap(([x, y]) => [x, y, 0.5]);
    const height = getOutlineHeight(strokeToElement(stroke, true));
    expect(Math.abs(height - getBrushWidth(1, true))).toBeLessThan(0.5);
  });
});

describe("getErasedStrokes", () => {
  const element = strokeToElement(line.flat(), false);
  const dot = strokeToElement([500, 500, 0.5], false);
  const strokes = [element, dot];

  it("finds the strokes that the eraser crosses", () => {
    expect(getErasedStrokes(strokes, [200, 150, 1, 200, 195, 1])).toEqual([
      element,
    ]);
    // fast, with no point near the stroke
    expect(getErasedStrokes(strokes, [150, 100, 1, 250, 300, 1])).toEqual([
      element,
    ]);
  });

  it("finds a dot, also by tapping it", () => {
    expect(getErasedStrokes(strokes, [505, 503, 1])).toEqual([dot]);
  });

  it("finds nothing next to them", () => {
    expect(getErasedStrokes(strokes, [200, 150, 1, 200, 180, 1])).toEqual([]);
    expect(getErasedStrokes(strokes, [300, 210, 1])).toEqual([]);
  });

  it("is fast on a full page", () => {
    const page = generateStrokes().map((points) =>
      strokeToElement(points, false),
    );
    const scribble = Array.from({ length: 500 }, (_, i) => [
      500 + 400 * Math.sin(i / 5),
      100 + i,
      0.5,
    ]).flat();
    const start = performance.now();
    expect(getErasedStrokes(page, scribble).length).toBeGreaterThan(100);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
