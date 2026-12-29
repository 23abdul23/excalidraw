import { describe, expect, it } from "vitest";

import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";

import type {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { editText, getEditBox, getTextToEdit } from "./editText";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

// (notes are opened with valid indices, see storage/notes.ts)
const elements = syncInvalidIndices(
  convertToExcalidrawElements(
    [
      { type: "text", id: "free", x: 0, y: 0, text: "Hello" },
      {
        type: "rectangle",
        id: "box",
        x: 0,
        y: 100,
        width: 100,
        height: 60,
        label: { text: "Hi" },
      },
      { type: "ellipse", id: "plain", x: 200, y: 0, width: 50, height: 50 },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[],
);
const map = new Map(elements.map((element) => [element.id, element]));
const byId = (list: readonly NonDeletedExcalidrawElement[], id: string) =>
  list.find((element) => element.id === id)!;
const label = elements.find(
  (element) => element.type === "text" && element.containerId === "box",
) as ExcalidrawTextElement;

describe("editText", () => {
  it("edits a text, or a shape's label, and nothing else", () => {
    expect(getTextToEdit(byId(elements, "free"), map)?.id).toBe("free");
    expect(getTextToEdit(byId(elements, "box"), map)?.id).toBe(label.id);
    expect(getTextToEdit(byId(elements, "plain"), map)).toBeNull();
  });

  it("opens free text at its corner, growing as it is typed", () => {
    expect(
      getEditBox(byId(elements, "free") as ExcalidrawTextElement, map),
    ).toEqual({ x: 0, y: 0, width: undefined });
  });

  it("opens a label as wide as it wraps in its shape", () => {
    const box = getEditBox(label, map);
    // (the website's 5 of padding on each side)
    expect(box).toMatchObject({ x: 5, width: 90 });
  });

  it("sizes free text again to what is typed", () => {
    const [text, ...rest] = editText(elements, "free", "Hello there");
    expect(rest).toEqual([]);
    expect(text).toMatchObject({
      id: "free",
      text: "Hello there",
      originalText: "Hello there",
      width: 110,
    });
  });

  it("wraps a label in its shape, which grows to fit it", () => {
    const changed = editText(
      elements,
      label.id,
      "a long label to wrap on lines",
    );
    const text = byId(changed, label.id) as ExcalidrawTextElement;
    expect(text.originalText).toBe("a long label to wrap on lines");
    expect(text.text).toContain("\n");
    expect(byId(changed, "box").height).toBeGreaterThan(60);
  });

  it("changes nothing for the same text", () => {
    expect(editText(elements, "free", "Hello")).toEqual([]);
  });
});
