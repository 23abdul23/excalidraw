import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import type {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import {
  getCopiedText,
  getFontName,
  getTextStyle,
  setTextStyle,
} from "./textStyle";

setCustomTextMetricsProvider({
  getLineWidth: (text, font) => text.length * parseFloat(font) * 0.5,
});

const elements = convertToExcalidrawElements(
  [
    { type: "text", id: "t", x: 0, y: 0, text: "Hello", fontSize: 20 },
    {
      type: "rectangle",
      id: "r",
      x: 0,
      y: 100,
      width: 200,
      height: 80,
      label: { text: "Box" },
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];
const map = new Map(elements.map((each) => [each.id, each]));
const text = (changed: NonDeletedExcalidrawElement[], id = "t") =>
  changed.find((each) => each.id === id) as ExcalidrawTextElement;
const labelId = elements.find(
  (each) => each.type === "text" && each.containerId === "r",
)!.id;

describe("text style", () => {
  it("shows what the texts and labels share", () => {
    expect(getTextStyle([map.get("t")!], map)).toMatchObject({
      fontSize: 20,
      textAlign: "left",
      verticalAlign: undefined,
    });
    expect(getTextStyle([map.get("r")!], map)).toMatchObject({
      textAlign: "center",
      verticalAlign: "middle",
    });
    expect(getTextStyle([map.get("t")!, map.get("r")!], map)?.textAlign).toBe(
      null,
    );
    expect(getTextStyle([], map)).toBeNull();
  });

  it("changes the font and lays the text out again, keeping its middle", () => {
    const before = map.get("t") as ExcalidrawTextElement;
    const changed = setTextStyle(elements, new Set(["t"]), { fontSize: 40 });
    const after = text(changed);
    expect(after.fontSize).toBe(40);
    expect(after.width).toBeCloseTo(before.width * 2);
    expect(after.y + after.height / 2).toBeCloseTo(
      before.y + before.height / 2,
    );
    // (the shown elements stay as they were)
    expect(before.fontSize).toBe(20);
  });

  it("steps the size as the website does", () => {
    const bigger = setTextStyle(elements, new Set(["t"]), { fontSizeStep: 1 });
    expect(text(bigger).fontSize).toBe(22);
    const smaller = setTextStyle(elements, new Set(["t"]), {
      fontSizeStep: -1,
    });
    expect(text(smaller).fontSize).toBe(18);
  });

  it("changes a shape's label through the shape", () => {
    const changed = setTextStyle(elements, new Set(["r"]), {
      verticalAlign: "top",
    });
    expect(text(changed, labelId).verticalAlign).toBe("top");
    const font = setTextStyle(elements, new Set(["r"]), { fontFamily: 6 });
    expect(text(font, labelId)).toMatchObject({ fontFamily: 6 });
    // a free text has no vertical align
    expect(
      setTextStyle(elements, new Set(["t"]), { verticalAlign: "top" }),
    ).toEqual([]);
  });

  it("copies the texts and labels, as the website does", () => {
    expect(getCopiedText([map.get("t")!, map.get("r")!], map)).toBe(
      "Hello\n\nBox",
    );
  });

  it("names fonts, a Google font by its own name", () => {
    expect(getFontName(5)).toBe("Excalifont");
    expect(getFontName(2)).toBe("Helvetica");
    expect(getFontName("google:Roboto Slab")).toBe("Roboto Slab");
  });
});
