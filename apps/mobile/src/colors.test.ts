import { describe, expect, it } from "vitest";

import { arrayToMap, COLOR_PALETTE } from "@excalidraw/common";
import {
  newElement,
  newImageElement,
  newStickyNoteElement,
  newTextElement,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { getPalette, getColor, setColor, toAndroidColor } from "./colors";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const box = (extra = {}) =>
  ({
    ...newElement({ type: "rectangle", x: 0, y: 0, width: 10, height: 10 }),
    ...extra,
  } as NonDeletedExcalidrawElement);

describe("getPalette", () => {
  it("has the website's stroke colours, each with its shades", () => {
    const palette = getPalette("strokeColor");
    expect(palette[0]).toEqual({
      name: "transparent",
      colors: ["transparent"],
    });
    expect(palette.find(({ name }) => name === "red")?.colors).toEqual(
      COLOR_PALETTE.red,
    );
    expect(palette.flatMap(({ colors }) => colors)).toContain(
      COLOR_PALETTE.black,
    );
  });
});

describe("getColor", () => {
  it("is the common colour, null if they differ, undefined without any", () => {
    const image = newImageElement({ type: "image", x: 0, y: 0 });
    const red = box({ strokeColor: "#e03131", backgroundColor: "#ffc9c9" });
    expect(getColor([red, image], "strokeColor")).toBe("#e03131");
    expect(getColor([red, image], "backgroundColor")).toBe("#ffc9c9");
    expect(getColor([red, box()], "strokeColor")).toBeNull();
    expect(getColor([image], "strokeColor")).toBeUndefined();
    expect(getColor([image], "backgroundColor")).toBeUndefined();
  });
});

describe("setColor", () => {
  it("colours the strokes of shapes and their labels, in new versions", () => {
    const shape = box({ boundElements: [{ id: "label", type: "text" }] });
    const label = {
      ...newTextElement({ text: "a", x: 0, y: 0 }),
      id: "label",
      containerId: shape.id,
    } as NonDeletedExcalidrawElement;
    const image = newImageElement({ type: "image", x: 0, y: 0 });
    const changed = setColor(
      [shape, image],
      "strokeColor",
      "#1971c2",
      arrayToMap([shape, label, image]),
    );
    expect(changed.map(({ id }) => id)).toEqual([shape.id, "label"]);
    expect(changed.every(({ strokeColor }) => strokeColor === "#1971c2")).toBe(
      true,
    );
    expect(changed[0].version).toBeGreaterThan(shape.version);
  });

  it("keeps a sticky note's ink readable, as the website does", () => {
    const note = newStickyNoteElement({
      type: "stickynote",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
    });
    const [changed] = setColor(
      [note],
      "strokeColor",
      "transparent",
      arrayToMap([note]),
    );
    expect(changed.strokeColor).not.toBe("transparent");
  });
});

describe("setColor for backgrounds", () => {
  it("fills what has a background, and keeps a sticky note a note", () => {
    const shape = box();
    const image = newImageElement({ type: "image", x: 0, y: 0 });
    const note = newStickyNoteElement({
      type: "stickynote",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
    });
    const changed = setColor(
      [shape, image, note],
      "backgroundColor",
      "transparent",
      arrayToMap([shape, image, note]),
    );
    expect(changed.map(({ id }) => id)).toEqual([shape.id, note.id]);
    expect(changed[0].backgroundColor).toBe("transparent");
    // (a note is never see-through)
    expect(changed[1].backgroundColor).not.toBe("transparent");
  });
});

describe("toAndroidColor", () => {
  it("gives the native ink a colour Android reads", () => {
    expect(toAndroidColor("#1e1e1e")).toBe("#1e1e1e");
    expect(toAndroidColor("tomato")).toBe("#ff6347");
    expect(toAndroidColor("#11223380")).toBe("#80112233");
    expect(toAndroidColor("not a colour")).toBe("#1e1e1e");
  });
});
