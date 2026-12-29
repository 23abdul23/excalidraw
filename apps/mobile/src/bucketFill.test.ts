import { COLOR_PALETTE } from "@excalidraw/common";
import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { bucketFill, getFillColor } from "./bucketFill";
import { getElementAt } from "./hitTest";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

const elements = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "box", x: 0, y: 0, width: 100, height: 100 },
    { type: "rectangle", id: "other", x: 300, y: 0, width: 100, height: 100 },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

const fillAt = (
  point: { x: number; y: number },
  all: NonDeletedExcalidrawElement[] = elements,
  color = "#b2f2bb",
) =>
  bucketFill(
    point,
    all,
    getElementAt(all, point, {
      zoom: 1,
      isFinger: false,
      selectedIds: new Set(),
    }),
    color,
  );

describe("bucketFill", () => {
  it("fills the inside of a shape with a closed line, in the engine's order", () => {
    const result = fillAt({ x: 50, y: 50 });
    expect(result && "add" in result && result.add).toMatchObject({
      type: "line",
      polygon: true,
      strokeColor: "transparent",
      backgroundColor: "#b2f2bb",
      fillStyle: "solid",
    });
    const { add } = result as { add: NonDeletedExcalidrawElement };
    expect(add.width).toBeGreaterThan(80);
    expect(add.width).toBeLessThanOrEqual(100);
  });

  it("gives an existing fill the new colour instead of a second one", () => {
    const first = fillAt({ x: 50, y: 50 }) as {
      add: NonDeletedExcalidrawElement;
      belowId?: string;
    };
    const all = [...elements];
    all.splice(
      first.belowId
        ? all.findIndex(({ id }) => id === first.belowId)
        : all.length,
      0,
      first.add,
    );
    const again = fillAt({ x: 50, y: 50 }, all, "#ffc9c9");
    expect(again).toEqual({
      restyle: expect.objectContaining({
        id: first.add.id,
        backgroundColor: "#ffc9c9",
      }),
    });
    expect(fillAt({ x: 50, y: 50 }, all, "#b2f2bb")).toBeNull();
  });

  it("does nothing on empty paper", () => {
    expect(fillAt({ x: 700, y: 700 })).toBeNull();
  });
});

describe("getFillColor", () => {
  it("takes the light shade of the pen's colour, green for black", () => {
    expect(getFillColor(COLOR_PALETTE.red[4])).toBe(COLOR_PALETTE.red[1]);
    expect(getFillColor("#1e1e1e")).toBe(COLOR_PALETTE.green[1]);
  });
});
