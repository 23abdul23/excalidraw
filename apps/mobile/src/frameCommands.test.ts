import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import {
  canWrapInFrame,
  getFrameContents,
  getFrameToUnwrap,
  getSelectedFrame,
  removeAllFromFrame,
  wrapInFrame,
} from "./frameCommands";

import type {
  ExcalidrawFrameLikeElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () => {
  const elements = convertToExcalidrawElements(
    [
      { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
      { type: "rectangle", id: "b", x: 150, y: 0, width: 50, height: 50 },
      // (lies within the selection's frame, though not selected)
      { type: "ellipse", id: "c", x: 120, y: 60, width: 20, height: 20 },
      { type: "ellipse", id: "far", x: 900, y: 0, width: 20, height: 20 },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];
  syncInvalidIndices(elements);
  return elements;
};

const apply = (
  elements: NonDeletedExcalidrawElement[],
  changed: NonDeletedExcalidrawElement[],
) => {
  const byId = new Map(changed.map((element) => [element.id, element]));
  return elements.map((element) => byId.get(element.id) ?? element);
};

describe("frame commands", () => {
  it("wraps the selection and what lies within it in a frame", () => {
    const elements = make();
    const ids = new Set(["a", "b"]);
    expect(canWrapInFrame(elements, ids)).toBe(true);
    const { frame, changed } = wrapInFrame(elements, ids, null);
    expect(frame).toMatchObject({ type: "frame", x: -16, y: -16 });
    expect(frame.width).toBe(232);
    const after = [...apply(elements, changed), frame].sort((x, y) =>
      x.index! < y.index! ? -1 : 1,
    );
    const inFrame = after.filter(({ frameId }) => frameId === frame.id);
    expect(inFrame.map(({ id }) => id).sort()).toEqual(["a", "b", "c"]);
    // its children just below it, as the website orders them
    expect(after.map(({ id }) => id)).toEqual(["a", "b", "c", frame.id, "far"]);
    expect(after.find(({ id }) => id === "far")!.frameId).toBe(null);

    const framed = after as NonDeletedExcalidrawElement[];
    const shown = framed.find(({ id }) => id === frame.id)!;
    expect(getSelectedFrame(framed, new Set([frame.id]))?.id).toBe(frame.id);
    expect(canWrapInFrame(framed, new Set([frame.id]))).toBe(false);
    expect(
      getFrameContents(framed, shown as ExcalidrawFrameLikeElement).sort(),
    ).toEqual(["a", "b", "c"]);
    // all of its children selected: "Remove frame" takes that one away
    expect(getFrameToUnwrap(framed, new Set(["a", "b", "c"]))?.id).toBe(
      frame.id,
    );
    expect(getFrameToUnwrap(framed, new Set(["a"]))).toBe(null);
    const emptied = apply(
      framed,
      removeAllFromFrame(framed, shown as ExcalidrawFrameLikeElement),
    );
    expect(emptied.every(({ frameId }) => !frameId)).toBe(true);
  });
});
