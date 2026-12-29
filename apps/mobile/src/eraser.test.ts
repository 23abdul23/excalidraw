import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getErasedIds } from "./eraser";
import { strokeToElement } from "./strokes";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const elements = [
  ...convertToExcalidrawElements(
    [
      // outline only
      { type: "rectangle", id: "box", x: 0, y: 0, width: 100, height: 100 },
      {
        type: "ellipse",
        id: "filled",
        x: 200,
        y: 0,
        width: 100,
        height: 100,
        backgroundColor: "#ffc9c9",
        fillStyle: "solid",
      },
      {
        type: "rectangle",
        id: "locked",
        x: 400,
        y: 0,
        width: 100,
        height: 100,
        locked: true,
      },
      {
        type: "diamond",
        id: "g1",
        x: 0,
        y: 300,
        width: 100,
        height: 100,
        groupIds: ["g"],
      },
      {
        type: "rectangle",
        id: "g2",
        x: 600,
        y: 600,
        width: 100,
        height: 100,
        groupIds: ["g"],
      },
      { type: "text", id: "text", x: 200, y: 300, text: "Hello" },
      {
        type: "rectangle",
        id: "labelled",
        x: 400,
        y: 300,
        width: 100,
        height: 100,
        label: { text: "A" },
      },
    ],
    { regenerateIds: false },
  ),
  { ...strokeToElement([0, 200, 0.5, 100, 200, 0.5], false), id: "stroke" },
] as NonDeletedExcalidrawElement[];

/** a short stroke of the eraser around x, y */
const at = (x: number, y: number) => [x - 2, y, 0.5, x + 2, y, 0.5];

describe("getErasedIds", () => {
  it("erases a shape across its outline, not inside an empty one", () => {
    expect(getErasedIds(elements, at(100, 50))).toEqual(["box"]);
    expect(getErasedIds(elements, at(50, 50))).toEqual([]);
  });

  it("erases a filled shape and text from inside", () => {
    expect(getErasedIds(elements, at(250, 50))).toEqual(["filled"]);
    expect(getErasedIds(elements, at(210, 310))).toEqual(["text"]);
  });

  it("erases a shape with its label from inside", () => {
    const label = elements.find(
      (element) => element.type === "text" && element.containerId,
    )!;
    expect(getErasedIds(elements, at(450, 350)).sort()).toEqual(
      [label.id, "labelled"].sort(),
    );
  });

  it("still erases strokes", () => {
    expect(getErasedIds(elements, at(50, 200))).toEqual(["stroke"]);
  });

  it("never erases a locked element", () => {
    expect(getErasedIds(elements, at(400, 50))).toEqual([]);
  });

  it("erases the whole group", () => {
    expect(getErasedIds(elements, at(50, 300)).sort()).toEqual(["g1", "g2"]);
  });

  it("erases what a long stroke crosses", () => {
    expect(getErasedIds(elements, [-50, 50, 0.5, 350, 50, 0.5]).sort()).toEqual(
      ["box", "filled"],
    );
  });
});
