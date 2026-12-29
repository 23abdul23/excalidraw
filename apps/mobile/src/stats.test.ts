import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getStats, setStat } from "./stats";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const elements = convertToExcalidrawElements(
  [
    {
      type: "rectangle",
      id: "a",
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      label: { text: "A" },
    },
    { type: "rectangle", id: "b", x: 300, y: 0, width: 100, height: 100 },
    {
      type: "arrow",
      id: "arrow",
      x: 110,
      y: 25,
      width: 180,
      height: 0,
      start: { id: "a" },
      end: { id: "b" },
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];
const map = new Map(elements.map((each) => [each.id, each]));
const a = map.get("a")!;
const label = elements.find(({ type }) => type === "text")!;

describe("getStats", () => {
  it("gives one element's numbers, with its label's font size", () => {
    expect(getStats([a], map)).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      angle: 0,
      fontSize: 20,
    });
  });

  it("gives the position and size of several", () => {
    expect(getStats([a, map.get("b")!], map)).toEqual({
      x: 0,
      y: 0,
      width: 400,
      height: 100,
      angle: null,
      fontSize: null,
    });
    expect(getStats([], map)).toBeNull();
  });
});

describe("setStat", () => {
  const set = (key: Parameters<typeof setStat>[2], value: number) =>
    new Map(
      setStat(elements, new Set(["a"]), key, value, 1).map((each) => [
        each.id,
        each,
      ]),
    );

  it("moves the element with its label and bound arrow", () => {
    const changed = set("x", 40);
    expect(changed.get("a")).toMatchObject({ x: 40 });
    expect(changed.get(label.id)!.x).toBe(label.x + 40);
    expect(changed.has("arrow")).toBe(true);
  });

  it("resizes, turns and changes the label's font size", () => {
    expect(set("width", 150).get("a")).toMatchObject({ width: 150, x: 0 });
    expect(set("height", 80).get("a")).toMatchObject({ height: 80 });
    // (the engine keeps room for the label)
    expect(set("height", 0).get("a")!.height).toBe(35);
    expect(set("angle", 450).get("a")!.angle).toBeCloseTo(Math.PI / 2);
    expect(set("fontSize", 2).get(label.id)).toMatchObject({ fontSize: 4 });
  });

  it("never changes the elements, nor anything for a bad number", () => {
    expect(set("x", NaN).size).toBe(0);
    expect(a.x).toBe(0);
  });
});
