import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import {
  getCopied,
  getFileIds,
  MAX_CLIPBOARD_FILES,
  parseClipboardText,
  placePasted,
  toClipboardText,
} from "./clipboard";

import type {
  ExcalidrawArrowElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () =>
  convertToExcalidrawElements(
    [
      {
        type: "rectangle",
        id: "a",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        label: { text: "A" },
      },
      { type: "rectangle", id: "b", x: 300, y: 0, width: 100, height: 100 },
      {
        type: "arrow",
        id: "arrow",
        x: 110,
        y: 50,
        width: 180,
        height: 0,
        start: { id: "a" },
        end: { id: "b" },
      },
      {
        type: "frame",
        id: "f",
        x: 0,
        y: 300,
        width: 200,
        height: 200,
        children: [],
      },
      { type: "ellipse", id: "e", x: 50, y: 350, width: 50, height: 50 },
    ],
    { regenerateIds: false },
  ).map((element) =>
    element.id === "e" ? { ...element, frameId: "f" } : element,
  ) as NonDeletedExcalidrawElement[];

describe("clipboard", () => {
  it("copies in the website's format and pastes new elements, bound, at a point", () => {
    const elements = make();
    const copied = getCopied(elements, new Set(["a", "b", "arrow"]));
    expect(copied).toHaveLength(4); // with the label
    const text = toClipboardText(copied, new Map());
    expect(JSON.parse(text).type).toBe("excalidraw/clipboard");
    const pasted = parseClipboardText(text);
    if (!("elements" in pasted)) {
      throw new Error("not elements");
    }
    const { added, skipped } = placePasted(pasted.elements, { x: 1000, y: 0 });
    expect(skipped).toBe(0);
    expect(added).toHaveLength(4);
    const ids = new Set(added.map(({ id }) => id));
    expect(ids.has("a")).toBe(false);
    // the arrow binds the new shapes
    const arrow = added.find(({ type }) => type === "arrow") as
      | ExcalidrawArrowElement
      | undefined;
    expect(ids.has(arrow!.startBinding!.elementId)).toBe(true);
    expect(ids.has(arrow!.endBinding!.elementId)).toBe(true);
    // centred on the point: 0..400 across becomes 800..1200
    const xs = added.filter(({ type }) => type === "rectangle").map((e) => e.x);
    expect(Math.min(...xs)).toBeCloseTo(800);
  });

  it("takes a frame's child out of it unless the frame is copied", () => {
    const elements = make();
    const alone = JSON.parse(
      toClipboardText(getCopied(elements, new Set(["e"])), new Map()),
    );
    expect(alone.elements[0].frameId).toBe(null);
    const withFrame = JSON.parse(
      toClipboardText(getCopied(elements, new Set(["f"])), new Map()),
    );
    expect(withFrame.elements.map(({ id }: { id: string }) => id)).toEqual(
      expect.arrayContaining(["f", "e"]),
    );
    expect(
      withFrame.elements.find(({ id }: { id: string }) => id === "e").frameId,
    ).toBe("f");
  });

  it("carries pictures that fit, and leaves out what it can't show", () => {
    const bytes = Uint8Array.from([137, 80, 78, 71, 0, 255]);
    const text = toClipboardText(
      [],
      new Map([
        ["small", { mimeType: "image/png", bytes }],
        [
          "big",
          {
            mimeType: "image/png",
            bytes: new Uint8Array(MAX_CLIPBOARD_FILES),
          },
        ],
      ]),
    );
    const pasted = parseClipboardText(text);
    expect("elements" in pasted && pasted.files).toEqual([
      ["small", { mimeType: "image/png", bytes }],
    ]);
    expect(
      getFileIds([{ type: "image", fileId: "x", status: "saved" } as never]),
    ).toEqual(["x"]);
    const { added, skipped } = placePasted(
      [{ type: "hologram", id: "h" } as never],
      { x: 0, y: 0 },
    );
    expect(added).toEqual([]);
    expect(skipped).toBe(1);
  });

  it("gives other text as text", () => {
    expect(parseClipboardText("hello")).toEqual({ text: "hello" });
    expect(parseClipboardText('{"a":1}')).toEqual({ text: '{"a":1}' });
  });
});
