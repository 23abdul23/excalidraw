import { ROUNDNESS } from "@excalidraw/common";
import { describe, expect, it } from "vitest";

import { getShapeBox, shapeToElement, TAP_SIZE } from "./shapes";

describe("getShapeBox", () => {
  it("spans the drag, in any direction", () => {
    expect(getShapeBox(100, 100, 40, 160, false, false)).toEqual([
      40, 100, 60, 60,
    ]);
    expect(getShapeBox(0, 0, 30, -10, false, false)).toEqual([0, -10, 30, 10]);
  });

  it("keeps the ratio, toward the drag", () => {
    expect(getShapeBox(0, 0, -30, 10, true, false)).toEqual([-30, 0, 30, 30]);
  });

  it("grows around the start from the centre", () => {
    expect(getShapeBox(50, 50, 70, 60, false, true)).toEqual([30, 40, 40, 20]);
    expect(getShapeBox(50, 50, 70, 60, true, true)).toEqual([30, 30, 40, 40]);
  });
});

describe("shapeToElement", () => {
  const options = {
    keepRatio: false,
    fromCenter: false,
    color: "#e03131",
    tapSlop: 5,
  };

  it("makes the shape dragged, in the pen's colour, with round edges", () => {
    const element = shapeToElement(
      "rectangle",
      { x: 10, y: 20 },
      { x: 110, y: 70 },
      options,
    );
    expect(element).toMatchObject({
      type: "rectangle",
      x: 10,
      y: 20,
      width: 100,
      height: 50,
      strokeColor: "#e03131",
      backgroundColor: "transparent",
      roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
      isDeleted: false,
    });
    expect(
      shapeToElement("diamond", { x: 0, y: 0 }, { x: 9, y: 9 }, options)
        .roundness,
    ).toEqual({ type: ROUNDNESS.PROPORTIONAL_RADIUS });
    expect(
      shapeToElement("ellipse", { x: 0, y: 0 }, { x: 9, y: 9 }, options)
        .roundness,
    ).toBeNull();
  });

  it("places a shape of the default size around a tap", () => {
    expect(
      shapeToElement(
        "ellipse",
        { x: 300, y: 300 },
        { x: 302, y: 301 },
        options,
      ),
    ).toMatchObject({
      x: 300 - TAP_SIZE / 2,
      y: 300 - TAP_SIZE / 2,
      width: TAP_SIZE,
      height: TAP_SIZE,
    });
  });
});
