import { describe, expect, it } from "vitest";

import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";

import { pointFrom } from "@excalidraw/math";

import type {
  ExcalidrawArrowElement,
  ExcalidrawLinearElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { arrowToElement } from "./arrows";
import {
  getSwitchedType,
  getSwitchTypes,
  LINE_TYPES,
  SHAPE_TYPES,
  switchShapes,
} from "./shapeSwitch";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

// (notes are opened with valid indices, see storage/notes.ts)
const elements = syncInvalidIndices(
  convertToExcalidrawElements(
    [
      {
        type: "rectangle",
        id: "box",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        roundness: { type: 3 },
        // fits the rectangle, not the diamond
        label: { text: "a\nb\nc" },
      },
      { type: "ellipse", id: "round", x: 300, y: 0, width: 100, height: 100 },
      {
        type: "line",
        id: "line",
        x: 0,
        y: 300,
        points: [pointFrom(0, 0), pointFrom(100, 0)],
      },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[],
);
const byId = (list: readonly NonDeletedExcalidrawElement[], id: string) =>
  list.find((element) => element.id === id)!;

describe("shape switch", () => {
  it("offers shapes first, then lines, as the website does", () => {
    expect(
      getSwitchTypes([byId(elements, "box"), byId(elements, "line")]),
    ).toBe(SHAPE_TYPES);
    expect(getSwitchTypes([byId(elements, "line")])).toBe(LINE_TYPES);
    expect(getSwitchedType([byId(elements, "box")])).toBe("rectangle");
    expect(
      getSwitchedType([byId(elements, "box"), byId(elements, "round")]),
    ).toBeNull();
  });

  it("switches a shape, keeping its id, style and label", () => {
    const changed = switchShapes(elements, new Set(["box"]), "diamond", 1);
    const box = byId(changed, "box");
    expect(box).toMatchObject({
      type: "diamond",
      x: 0,
      width: 100,
      // a diamond's corners round in proportion, as on the website
      roundness: { type: 2 },
    });
    expect(box.version).toBeGreaterThan(byId(elements, "box").version);
    expect(box.boundElements).toEqual(byId(elements, "box").boundElements);
    // the diamond grows to fit its label, as on the website
    expect(box.height).toBeGreaterThan(100);
    expect(changed.map(({ id }) => id)).not.toContain("round");
  });

  it("moves the arrows bound to a switched shape to its new outline", () => {
    const shapes = elements.filter(({ type }) => type !== "line");
    const { arrow, changed: bound } = arrowToElement(
      { points: [296, 20, 200, 20, 104, 20], isClosed: false },
      "#1e1e1e",
      shapes,
      1,
    );
    const all = shapes.map(
      (element) => bound.find(({ id }) => id === element.id) ?? element,
    );
    all.push(arrow);
    expect(getSwitchTypes([arrow])).toBeNull();
    const changed = switchShapes(
      syncInvalidIndices(all),
      new Set(["round"]),
      "rectangle",
      1,
    );
    expect(byId(changed, "round").type).toBe("rectangle");
    expect((arrow as ExcalidrawArrowElement).startBinding).toMatchObject({
      elementId: "round",
      mode: "orbit",
    });
    // its start was by the ellipse's outline (far right of x 300 at y 20), and
    // is now a binding gap from the rectangle's edge at x 300
    const moved = byId(changed, arrow.id) as ExcalidrawArrowElement;
    expect(moved.x).not.toBe(arrow.x);
    expect(moved.x).toBeGreaterThan(290);
    expect(moved.x).toBeLessThan(300);
  });

  it("switches a line to an arrow and back", () => {
    const [arrow] = switchShapes(elements, new Set(["line"]), "arrow", 1);
    expect(arrow).toMatchObject({
      id: "line",
      type: "arrow",
      startArrowhead: null,
      endArrowhead: "arrow",
      points: (byId(elements, "line") as ExcalidrawLinearElement).points,
    });
    const [line] = switchShapes(
      elements.map((element) => (element.id === "line" ? arrow : element)),
      new Set(["line"]),
      "line",
      1,
    );
    expect(line).toMatchObject({ id: "line", type: "line" });
    expect(line).toMatchObject({ startArrowhead: null, endArrowhead: null });
  });
});
