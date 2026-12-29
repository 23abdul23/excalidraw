import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { sketchToShape } from "./autoshape";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

/** pen points along the corners, `steps` between each two */
const along = (corners: [number, number][], steps = 20) => {
  const points: number[] = [];
  for (let i = 0; i < corners.length - 1; i++) {
    const [x0, y0] = corners[i];
    const [x1, y1] = corners[i + 1];
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      points.push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.5);
    }
  }
  const [x, y] = corners[corners.length - 1];
  return [...points, x, y, 0.5];
};

const circle = (cx: number, cy: number, r: number) =>
  along(
    Array.from({ length: 41 }, (_, i): [number, number] => [
      cx + r * Math.cos((i / 40) * 2 * Math.PI),
      cy + r * Math.sin((i / 40) * 2 * Math.PI),
    ]),
    2,
  );

const box = convertToExcalidrawElements(
  [{ type: "rectangle", id: "box", x: 0, y: 0, width: 100, height: 100 }],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

describe("sketchToShape", () => {
  it("makes a rectangle of a rough box, in the pen's colour", () => {
    const result = sketchToShape(
      along([
        [500, 500],
        [800, 502],
        [801, 700],
        [499, 698],
        [500, 503],
      ]),
      "#e03131",
      [],
      1,
    );
    expect(result?.element).toMatchObject({
      type: "rectangle",
      strokeColor: "#e03131",
    });
    expect(result?.element.width).toBeCloseTo(302, -1);
  });

  it("makes an ellipse of a circle", () => {
    expect(
      sketchToShape(circle(600, 600, 150), "#000", [], 1)?.element.type,
    ).toBe("ellipse");
  });

  it("keeps a line that touches no shape a line", () => {
    const result = sketchToShape(
      along([
        [300, 300],
        [700, 310],
      ]),
      "#000",
      box,
      1,
    );
    expect(result?.element.type).toBe("line");
    expect(result?.changed).toEqual([]);
  });

  it("makes a line from a shape an arrow bound to it", () => {
    const result = sketchToShape(
      along([
        [50, 50],
        [500, 60],
      ]),
      "#000",
      box,
      1,
    );
    expect(result?.element).toMatchObject({
      type: "arrow",
      startBinding: { elementId: "box" },
    });
    expect(result?.changed.map(({ id }) => id)).toEqual(["box"]);
  });

  it("keeps a scribble as it is", () => {
    expect(
      sketchToShape(
        along(
          [
            [0, 0],
            [10, 300],
            [30, 5],
            [60, 280],
            [90, 10],
            [95, 290],
            [300, 120],
          ],
          5,
        ),
        "#000",
        [],
        1,
      ),
    ).toBeNull();
  });
});
