import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it, vi } from "vitest";

import { arrowToElement, getBindDistance, getBindTargets } from "../arrows";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

const { getBindTargetAt } = await import("./drawBindTarget");

const shapes = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "big", x: 0, y: 0, width: 400, height: 400 },
    { type: "ellipse", id: "small", x: 100, y: 100, width: 100, height: 100 },
    { type: "diamond", id: "d", x: 600, y: 0, width: 100, height: 100 },
    { type: "line", id: "l", x: 0, y: 600, width: 100, height: 0 },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

describe("R01 binding targets", () => {
  it("binds within 24 dp, in the engine's range", () => {
    expect(getBindDistance(1)).toBe(24);
    expect(getBindDistance(4)).toBe(15);
    expect(getBindDistance(0.25)).toBe(30);
  });

  it("finds the smallest shape near the pen, by its outline", () => {
    const targets = getBindTargets(shapes);
    expect(targets.map(({ kind }) => kind)).toEqual([
      "rectangle",
      "ellipse",
      "diamond",
    ]);
    const at = (x: number, y: number) =>
      getBindTargetAt(targets, x, y, 24)?.kind ?? null;
    expect(at(150, 150)).toBe("ellipse");
    expect(at(150, 80)).toBe("ellipse");
    // the ellipse's corner is far from its outline
    expect(at(95, 95)).toBe("rectangle");
    expect(at(650, -20)).toBe("diamond");
    // the diamond's corner
    expect(at(605, 5)).toBe(null);
    expect(at(500, 500)).toBe(null);
  });

  it("binds an end 20 units from a shape (beyond the website's 15)", () => {
    const { arrow } = arrowToElement(
      { points: [150, 600, 150, 420], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
    );
    expect(arrow).toMatchObject({ endBinding: { elementId: "big" } });
  });

  it("binds nothing with binding off", () => {
    const { arrow, changed } = arrowToElement(
      { points: [150, 600, 150, 150], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
      false,
      false,
    );
    expect(arrow).toMatchObject({ startBinding: null, endBinding: null });
    expect(changed).toEqual([]);
  });
});
