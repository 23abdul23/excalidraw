import { ROUNDNESS } from "@excalidraw/common";
import { describe, expect, it } from "vitest";

import { getShapeBox, getTapSize, shapeToElement, TAP_SIZE } from "./shapes";

import type { ShapeKind } from "./shapes";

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

  it("fills a shape with the tool's background, none by default", () => {
    const at = { x: 0, y: 0 };
    expect(shapeToElement("ellipse", at, at, options).backgroundColor).toBe(
      "transparent",
    );
    expect(
      shapeToElement("ellipse", at, at, { ...options, background: "#a5d8ff" })
        .backgroundColor,
    ).toBe("#a5d8ff");
  });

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

describe("sticky notes", () => {
  const options = {
    keepRatio: false,
    fromCenter: false,
    color: "#e03131",
    tapSlop: 5,
  };

  it("places the website's default note around a tap", () => {
    expect(
      shapeToElement(
        "stickynote",
        { x: 500, y: 500 },
        { x: 501, y: 500 },
        options,
      ),
    ).toMatchObject({
      type: "stickynote",
      x: 375,
      y: 375,
      width: 250,
      height: 250,
      baseHeight: 250,
      backgroundColor: "#ffdf6b",
      fillStyle: "solid",
    });
  });

  it("sizes a square with a drag, from where it began", () => {
    expect(
      shapeToElement(
        "stickynote",
        { x: 500, y: 500 },
        { x: 300, y: 620 },
        options,
      ),
    ).toMatchObject({ x: 300, y: 500, width: 200, height: 200 });
  });

  it("is never smaller than its label needs", () => {
    const note = shapeToElement(
      "stickynote",
      { x: 0, y: 0 },
      { x: 20, y: 20 },
      options,
    );
    expect(note.width).toBe(note.height);
    expect(note.width).toBeGreaterThanOrEqual(75);
  });
});

describe("a drop from the toolbar", () => {
  it.each<ShapeKind>([
    "rectangle",
    "diamond",
    "ellipse",
    "stickynote",
    "frame",
  ])("places a %s where its preview was", (kind) => {
    // the preview the Editor draws while a button is dragged out
    const half = getTapSize(kind) / 2;
    const [x, y, width, height] = getShapeBox(
      400,
      300,
      400 + half,
      300 + half,
      true,
      true,
    );
    const dropped = shapeToElement(
      kind,
      { x: 400, y: 300 },
      { x: 400, y: 300 },
      { keepRatio: false, fromCenter: false, color: "#1e1e1e", tapSlop: 6 },
    );
    expect(dropped).toMatchObject({ x, y, width, height });
  });
});
