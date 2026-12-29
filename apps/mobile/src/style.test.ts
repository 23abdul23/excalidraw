import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getPressure, setPressure } from "./style";
import { strokeToElement } from "./strokes";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

const stroke = (hasPressure: boolean) =>
  strokeToElement(
    [0, 0, 0.3, 50, 50, 0.9],
    hasPressure,
  ) as NonDeletedExcalidrawElement;
const [box] = convertToExcalidrawElements([
  { type: "rectangle", x: 0, y: 0, width: 10, height: 10 },
]) as NonDeletedExcalidrawElement[];

describe("pressure of strokes", () => {
  it("is on only if every stroke has it, unknown without strokes", () => {
    expect(getPressure([stroke(true), box])).toBe(true);
    expect(getPressure([stroke(true), stroke(false)])).toBe(false);
    expect(getPressure([box])).toBeNull();
  });

  it("changes only the strokes, keeping their other options", () => {
    const changed = setPressure([stroke(false), box], true);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatchObject({
      type: "freedraw",
      strokeOptions: {
        variability: "variable",
        streamline: expect.any(Number),
      },
    });
    expect(getPressure(setPressure(changed, false))).toBe(false);
  });
});
