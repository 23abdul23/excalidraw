import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getElementAt } from "./hitTest";

import type { HitOptions } from "./hitTest";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

const make = (
  skeletons: Parameters<typeof convertToExcalidrawElements>[0],
): NonDeletedExcalidrawElement[] =>
  convertToExcalidrawElements(skeletons, {
    regenerateIds: false,
  }) as NonDeletedExcalidrawElement[];

const PEN: HitOptions = { zoom: 1, isFinger: false };

// (labels are measured; the size doesn't matter here)
setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

describe("getElementAt", () => {
  const [empty, filled] = make([
    { type: "rectangle", id: "empty", x: 0, y: 0, width: 200, height: 100 },
    {
      type: "rectangle",
      id: "filled",
      x: 300,
      y: 0,
      width: 200,
      height: 100,
      backgroundColor: "#ffc9c9",
    },
  ]);
  const elements = [empty, filled];
  const at = (x: number, y: number, options = PEN, list = elements) =>
    getElementAt(list, { x, y }, options)?.id ?? null;

  it("hits an empty shape on its lines only, a filled one inside too", () => {
    expect(at(1, 50)).toBe("empty");
    expect(at(100, 50)).toBeNull();
    expect(at(400, 50)).toBe("filled");
    expect(at(250, 50)).toBeNull();
  });

  it("hits a selected shape anywhere in its box", () => {
    expect(at(100, 50, { ...PEN, selectedIds: new Set(["empty"]) })).toBe(
      "empty",
    );
  });

  it("reaches further for a finger and when zoomed out", () => {
    expect(at(-12, 50)).toBeNull();
    expect(at(-12, 50, { zoom: 1, isFinger: true })).toBe("empty");
    expect(at(-12, 50, { zoom: 0.5, isFinger: false })).toBe("empty");
  });

  it("finds the top shape that is hit", () => {
    const [below, empty, filled] = make([
      { type: "rectangle", id: "below", x: 0, y: 0, width: 100, height: 100 },
      { type: "ellipse", id: "empty", x: -50, y: -50, width: 400, height: 400 },
      {
        type: "ellipse",
        id: "filled",
        x: 1000,
        y: 0,
        width: 100,
        height: 100,
        backgroundColor: "#ffc9c9",
      },
    ]);
    expect(at(100, 50, PEN, [below, empty])).toBe("below");
    expect(at(1050, 50, PEN, [below, empty, filled])).toBe("filled");
    expect(at(1050, 50, PEN, [{ ...filled, id: "under" }, filled])).toBe(
      "filled",
    );
  });

  it("finds a shape by its label, and never the label alone", () => {
    const labelled = make([
      {
        type: "rectangle",
        id: "box",
        x: 0,
        y: 0,
        width: 300,
        height: 100,
        label: { text: "Label" },
      },
    ]);
    expect(labelled).toHaveLength(2);
    expect(at(150, 50, PEN, labelled)).toBe("box");
  });

  it("skips locked elements", () => {
    expect(at(400, 50, PEN, [empty, { ...filled, locked: true }])).toBeNull();
  });
});
