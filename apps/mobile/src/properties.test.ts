import { describe, expect, it } from "vitest";

import { FREEDRAW_STROKE_WIDTH, ROUNDNESS } from "@excalidraw/common";
import {
  newElement,
  newFreeDrawElement,
  newImageElement,
  newLinearElement,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { frameToElement } from "./frames";
import {
  DEFAULT_ITEM_STYLE,
  getProperty,
  PROPERTIES,
  setProperty,
  toWidthKey,
  withItemStyle,
} from "./properties";

const byKey = (key: string) => PROPERTIES.find((each) => each.key === key)!;
const box = (extra = {}) =>
  ({
    ...newElement({ type: "rectangle", x: 0, y: 0, width: 10, height: 10 }),
    ...extra,
  } as NonDeletedExcalidrawElement);
const stroke = newFreeDrawElement({
  type: "freedraw",
  x: 0,
  y: 0,
  points: [],
  simulatePressure: false,
}) as NonDeletedExcalidrawElement;
const line = newLinearElement({
  type: "line",
  x: 0,
  y: 0,
}) as NonDeletedExcalidrawElement;
const image = newImageElement({ type: "image", x: 0, y: 0 });

describe("getProperty", () => {
  it("is the common option, null if they differ, undefined if none has it", () => {
    const fill = byKey("fillStyle");
    expect(getProperty([box({ fillStyle: "solid" }), image], fill)).toBe(
      "solid",
    );
    expect(
      getProperty(
        [box({ fillStyle: "solid" }), box({ fillStyle: "hachure" })],
        fill,
      ),
    ).toBeNull();
    expect(getProperty([image], fill)).toBeUndefined();
  });

  it("reads stroke widths by type, as the website names them", () => {
    const width = byKey("strokeWidth");
    // (bold for a shape is 2, for a pen stroke 1)
    expect(getProperty([box({ strokeWidth: 2 })], width)).toBe("medium");
    expect(
      getProperty([{ ...stroke, strokeWidth: 1 } as typeof stroke], width),
    ).toBe("medium");
  });
});

describe("setProperty", () => {
  it("changes only what has the property, in new versions", () => {
    const changed = setProperty([box(), image], byKey("strokeStyle"), "dashed");
    expect(changed).toHaveLength(1);
    expect(changed[0].strokeStyle).toBe("dashed");
    expect(changed[0].version).toBeGreaterThan(1);
  });

  it("gives each type its own stroke width", () => {
    const [shape, pen] = setProperty(
      [box(), stroke],
      byKey("strokeWidth"),
      "bold",
    );
    expect(shape.strokeWidth).toBe(4);
    expect(pen.strokeWidth).toBe(FREEDRAW_STROKE_WIDTH.bold);
  });

  it("rounds a rectangle adaptively and a line proportionally", () => {
    const [shape, rounded] = setProperty(
      [box({ roundness: null }), line],
      byKey("roundness"),
      "round",
    );
    expect(shape.roundness).toEqual({ type: ROUNDNESS.ADAPTIVE_RADIUS });
    expect(rounded.roundness).toEqual({ type: ROUNDNESS.PROPORTIONAL_RADIUS });
    expect(
      setProperty([box()], byKey("roundness"), "sharp")[0].roundness,
    ).toBeNull();
  });
});

describe("withItemStyle", () => {
  it("gives a new shape the tool's style and the pen's width", () => {
    const shape = withItemStyle(
      box(),
      { ...DEFAULT_ITEM_STYLE, fillStyle: "hachure", roundness: "sharp" },
      FREEDRAW_STROKE_WIDTH.bold,
    );
    expect(shape).toMatchObject({
      fillStyle: "hachure",
      strokeWidth: 4,
      roundness: null,
      roughness: 1,
    });
  });

  it("leaves a frame in its own style", () => {
    const frame = frameToElement({ x: 0, y: 0, width: 10, height: 10 });
    expect(
      withItemStyle(frame, { ...DEFAULT_ITEM_STYLE, roughness: 2 }, 2),
    ).toEqual(frame);
  });
});

describe("toWidthKey", () => {
  it("names the toolbar's pen widths", () => {
    expect(toWidthKey(FREEDRAW_STROKE_WIDTH.thin)).toBe("thin");
    expect(toWidthKey(FREEDRAW_STROKE_WIDTH.medium)).toBe("medium");
    expect(toWidthKey(3)).toBe("medium");
  });
});
