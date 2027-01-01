import { describe, expect, it } from "vitest";

import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";

import type {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { getFixedWidthTexts, resetTextWidth } from "./textWidth";
import { transformSelected } from "./transform";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const elements = convertToExcalidrawElements(
  [{ type: "text", id: "text", x: 0, y: 0, text: "one two three" }],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];
const ids = new Set(["text"]);

describe("text width", () => {
  it("wraps a text at the width a side handle gives it", () => {
    expect(elements[0]).toMatchObject({ autoResize: true, width: 130 });
    const [text] = transformSelected(
      elements,
      ids,
      "e",
      { x: 80, y: 10 },
      { x: 65, y: 12.5 },
    ) as ExcalidrawTextElement[];
    expect(text).toMatchObject({
      autoResize: false,
      width: 80,
      text: "one two\nthree",
      originalText: "one two three",
    });
    expect(getFixedWidthTexts([text as NonDeletedExcalidrawElement])).toEqual([
      text,
    ]);
  });

  it("makes it grow with what is typed again, in place", () => {
    const [wrapped] = transformSelected(
      elements,
      ids,
      "e",
      { x: 80, y: 10 },
      { x: 65, y: 12.5 },
    );
    const [text] = resetTextWidth([wrapped], ids) as ExcalidrawTextElement[];
    expect(text).toMatchObject({
      autoResize: true,
      width: 130,
      text: "one two three",
      x: 0,
      y: 0,
    });
    expect(resetTextWidth(elements, ids)).toEqual([]);
  });
});
