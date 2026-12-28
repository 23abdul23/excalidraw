import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { moveSelected, transformSelected } from "./transform";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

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
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];

const byId = (elements: NonDeletedExcalidrawElement[]) =>
  new Map(elements.map((element) => [element.id, element]));

describe("moveSelected", () => {
  it("moves the selection with its label, and the arrows bound to it follow", () => {
    const elements = make();
    const before = JSON.stringify(elements);
    const moved = byId(moveSelected(elements, new Set(["a"]), 0, 200));
    expect(moved.get("a")).toMatchObject({ x: 0, y: 200 });
    const label = elements.find(({ type }) => type === "text")!;
    expect(moved.get(label.id)?.y).toBeCloseTo(label.y + 200);
    // the arrow now starts lower
    const arrow = moved.get("arrow")!;
    expect(arrow).toBeDefined();
    expect(arrow.y).toBeGreaterThan(100);
    expect(moved.has("b")).toBe(false);
    // the elements given stay as they were
    expect(JSON.stringify(elements)).toBe(before);
  });
});

describe("transformSelected", () => {
  it("resizes from a corner", () => {
    const elements = make();
    const resized = byId(
      transformSelected(
        elements,
        new Set(["b"]),
        "se",
        { x: 500, y: 150 },
        { x: 350, y: 50 },
      ),
    );
    expect(resized.get("b")).toMatchObject({
      x: 300,
      y: 0,
      width: 200,
      height: 150,
    });
  });

  it("keeps the ratio and the centre when asked", () => {
    const elements = make();
    const resized = byId(
      transformSelected(
        elements,
        new Set(["b"]),
        "e",
        { x: 450, y: 50 },
        { x: 350, y: 50 },
        { keepRatio: true, fromCenter: true },
      ),
    ).get("b")!;
    expect(resized.width).toBeCloseTo(200);
    expect(resized.height).toBeCloseTo(200);
    expect(resized.x + resized.width / 2).toBeCloseTo(350);
    expect(resized.y + resized.height / 2).toBeCloseTo(50);
  });

  it("turns around the centre", () => {
    const elements = make();
    // the handle dragged to the right of the centre: a quarter turn
    const turned = byId(
      transformSelected(
        elements,
        new Set(["b"]),
        "rotation",
        { x: 500, y: 50 },
        { x: 350, y: 50 },
      ),
    );
    expect(turned.get("b")!.angle).toBeCloseTo(Math.PI / 2);
  });
});
