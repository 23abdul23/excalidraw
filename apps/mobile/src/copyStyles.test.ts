import { beforeEach, describe, expect, it } from "vitest";

import { FONT_FAMILY, ROUNDNESS } from "@excalidraw/common";
import {
  newArrowElement,
  newElement,
  newTextElement,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import {
  clearCopiedStyles,
  copyStyles,
  hasCopiedStyles,
  pasteStyles,
} from "./copyStyles";
import { frameToElement } from "./frames";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const styled = {
  ...newElement({
    type: "rectangle",
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    strokeColor: "#e03131",
    backgroundColor: "#ffc9c9",
    fillStyle: "hachure",
    strokeWidth: 4,
    strokeStyle: "dashed",
    roughness: 2,
    opacity: 60,
  }),
  id: "styled",
  roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
} as NonDeletedExcalidrawElement;

beforeEach(clearCopiedStyles);

describe("copy and paste styles", () => {
  it("pastes nothing before something is copied", () => {
    expect(hasCopiedStyles()).toBe(false);
    expect(pasteStyles(new Set(["x"]), [styled])).toEqual([]);
  });

  it("gives the selection the copied style, as the website does", () => {
    const ellipse = {
      ...newElement({ type: "ellipse", x: 200, y: 0, width: 50, height: 50 }),
      id: "ellipse",
    } as NonDeletedExcalidrawElement;
    copyStyles(styled, [styled, ellipse]);
    expect(hasCopiedStyles()).toBe(true);
    // (notes are opened with valid indices, see storage/notes.ts)
    const [changed, ...rest] = pasteStyles(
      new Set([ellipse.id]),
      syncInvalidIndices([styled, ellipse]),
    );
    expect(rest).toEqual([]);
    expect(changed).toMatchObject({
      id: ellipse.id,
      strokeColor: "#e03131",
      backgroundColor: "#ffc9c9",
      fillStyle: "hachure",
      strokeWidth: 4,
      strokeStyle: "dashed",
      roughness: 2,
      opacity: 60,
      // an ellipse has no corners to round
      roundness: null,
    });
    expect(changed.version).toBeGreaterThan(ellipse.version);
  });

  it("gives a label the copied label's font, and keeps a frame a frame", () => {
    const shape = {
      ...styled,
      id: "box",
      boundElements: [{ id: "label", type: "text" }],
    } as NonDeletedExcalidrawElement;
    const label = {
      ...newTextElement({
        text: "Hi",
        x: 10,
        y: 10,
        fontSize: 36,
        fontFamily: FONT_FAMILY.Nunito,
      }),
      id: "label",
      containerId: "box",
    } as NonDeletedExcalidrawElement;
    const target = {
      ...newElement({
        type: "rectangle",
        x: 0,
        y: 200,
        width: 100,
        height: 50,
      }),
      id: "target",
      boundElements: [{ id: "label2", type: "text" }],
    } as NonDeletedExcalidrawElement;
    const label2 = {
      ...newTextElement({ text: "Yo", x: 10, y: 210 }),
      id: "label2",
      containerId: "target",
    } as NonDeletedExcalidrawElement;
    const frame = frameToElement({ x: 300, y: 0, width: 100, height: 100 });
    const all = [shape, label, target, label2, frame];
    copyStyles(shape, all);
    const changed = pasteStyles(new Set(["target", frame.id]), all);
    const byId = new Map(changed.map((element) => [element.id, element]));
    expect(byId.get("label2")).toMatchObject({
      fontSize: 36,
      fontFamily: FONT_FAMILY.Nunito,
    });
    expect(byId.get(frame.id)).toMatchObject({
      backgroundColor: "transparent",
      roundness: null,
    });
  });

  it("copies an arrow's heads to an arrow", () => {
    const from = newArrowElement({
      type: "arrow",
      x: 0,
      y: 0,
      startArrowhead: "circle",
      endArrowhead: "triangle",
    }) as NonDeletedExcalidrawElement;
    const to = newArrowElement({
      type: "arrow",
      x: 0,
      y: 100,
      startArrowhead: null,
      endArrowhead: "arrow",
    }) as NonDeletedExcalidrawElement;
    copyStyles(from, [from, to]);
    expect(pasteStyles(new Set([to.id]), [from, to])[0]).toMatchObject({
      startArrowhead: "circle",
      endArrowhead: "triangle",
    });
  });
});
