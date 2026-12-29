import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { align, canAlign, canDistribute, distribute, reorder } from "./arrange";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () => {
  const elements = convertToExcalidrawElements(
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
      { type: "rectangle", id: "b", x: 200, y: 50, width: 50, height: 50 },
      { type: "ellipse", id: "c", x: 500, y: 20, width: 100, height: 40 },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];
  // the label just above its shape, as the website draws one
  const label = elements.pop()!;
  elements.splice(1, 0, label);
  syncInvalidIndices(elements);
  return elements;
};

/** the ids bottom to top, after the changes */
const order = (
  elements: NonDeletedExcalidrawElement[],
  changed: NonDeletedExcalidrawElement[],
) => {
  const byId = new Map(changed.map((element) => [element.id, element]));
  return elements
    .map((element) => byId.get(element.id) ?? element)
    .sort((a, b) => (a.index! < b.index! ? -1 : 1))
    .map(({ id, type }) => (type === "text" ? "label" : id));
};

describe("reorder", () => {
  it("moves the selection with its label as the website does", () => {
    const elements = make();
    expect(order(elements, [])).toEqual(["a", "label", "b", "c"]);
    const a = new Set(["a"]);
    expect(order(elements, reorder(elements, a, "toFront"))).toEqual([
      "b",
      "c",
      "a",
      "label",
    ]);
    expect(order(elements, reorder(elements, a, "forward"))).toEqual([
      "b",
      "a",
      "label",
      "c",
    ]);
    const c = new Set(["c"]);
    expect(order(elements, reorder(elements, c, "toBack"))).toEqual([
      "c",
      "a",
      "label",
      "b",
    ]);
    expect(order(elements, reorder(elements, c, "backward"))).toEqual([
      "a",
      "label",
      "c",
      "b",
    ]);
    // at the bottom already, it stays there
    expect(order(elements, reorder(elements, a, "toBack"))).toEqual(
      order(elements, []),
    );
  });
});

describe("align and distribute", () => {
  it("aligns the selection's left edges, the label goes along", () => {
    const elements = make();
    const moved = new Map(
      align(elements, new Set(["b", "c"]), {
        position: "start",
        axis: "x",
      }).map((element) => [element.id, element]),
    );
    expect(moved.get("c")?.x).toBe(200);
    expect(moved.has("b")).toBe(false);
    const top = align(elements, new Set(["a", "b"]), {
      position: "start",
      axis: "y",
    });
    const label = elements.find(({ type }) => type === "text")!;
    expect(top.find(({ id }) => id === "b")?.y).toBe(0);
    expect(top.some(({ id }) => id === label.id)).toBe(false);
  });

  it("spaces 3 or more evenly", () => {
    const elements = make();
    const ids = new Set(["a", "b", "c"]);
    const moved = distribute(elements, ids, { space: "between", axis: "x" });
    // gaps: 0..100, b, 500..600: the 350 left over shared by 2 gaps
    expect(moved.find(({ id }) => id === "b")?.x).toBe(275);
  });

  it("is offered for 2 (align) or 3 (distribute) parts, a group is one", () => {
    // (one selected group alone aligns what is in it, as on the website)
    const elements = make();
    expect(canAlign(elements, new Set(["a"]))).toBe(false);
    expect(canAlign(elements, new Set(["a", "b"]))).toBe(true);
    expect(canDistribute(elements, new Set(["a", "b"]))).toBe(false);
    expect(canDistribute(elements, new Set(["a", "b", "c"]))).toBe(true);
    const grouped = elements.map((element) =>
      element.id === "a" || element.id === "b"
        ? { ...element, groupIds: ["g"] }
        : element,
    );
    expect(canAlign(grouped, new Set(["a", "b"]))).toBe(true);
    expect(canAlign(grouped, new Set(["a", "b", "c"]))).toBe(true);
    expect(canDistribute(grouped, new Set(["a", "b", "c"]))).toBe(false);
  });
});
