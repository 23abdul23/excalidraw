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

import {
  addLabel,
  bindText,
  canTakeLabel,
  getTextsToWrap,
  getLabelBox,
  getTextToBind,
  hasLabel,
  unbindText,
  wrapInContainers,
} from "./labels";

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
        height: 60,
        strokeColor: "#1971c2",
      },
      { type: "ellipse", id: "other", x: 300, y: 0, width: 50, height: 50 },
      {
        type: "text",
        id: "free",
        x: 0,
        y: 200,
        text: "Hello",
        strokeColor: "#e03131",
      },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[],
);
const byId = (list: readonly NonDeletedExcalidrawElement[], id: string) =>
  list.find((element) => element.id === id)!;
/** the elements after a change, in their order */
const apply = ({
  added,
  changed,
}: {
  added: NonDeletedExcalidrawElement[];
  changed: NonDeletedExcalidrawElement[];
}) =>
  [
    ...elements.map(
      (element) => changed.find(({ id }) => id === element.id) ?? element,
    ),
    ...added,
  ].sort((a, b) => (a.index! < b.index! ? -1 : 1));

describe("labels", () => {
  it("adds a label to a shape, in its colour, just above it", () => {
    expect(canTakeLabel(byId(elements, "box"), elements)).toBe(true);
    expect(canTakeLabel(byId(elements, "free"), elements)).toBe(false);
    const change = addLabel(elements, "box", "Hi");
    const [label] = change.added as ExcalidrawTextElement[];
    expect(label).toMatchObject({
      containerId: "box",
      text: "Hi",
      strokeColor: "#1971c2",
      textAlign: "center",
      verticalAlign: "middle",
    });
    expect(byId(change.changed, "box").boundElements).toEqual([
      { type: "text", id: label.id },
    ]);
    const after = apply(change);
    expect(after.map(({ id }) => id)).toEqual([
      "box",
      label.id,
      "other",
      "free",
    ]);
    expect(canTakeLabel(byId(after, "box"), after)).toBe(false);
  });

  it("opens a new label's field across the middle of its shape", () => {
    // (the website's 5 of padding, and a line of 20 * 1.25)
    expect(getLabelBox(byId(elements, "box"))).toEqual({
      x: 5,
      y: 30 - 12.5,
      width: 90,
    });
  });

  it("binds a text to a shape, and frees it again as it looks", () => {
    const selected = [byId(elements, "free"), byId(elements, "box")];
    expect(getTextToBind(selected, elements)).toMatchObject({
      text: { id: "free" },
      container: { id: "box" },
    });
    expect(getTextsToWrap(selected, elements)).toEqual([]);
    const bound = apply(bindText(elements, "free", "box"));
    expect(bound.map(({ id }) => id)).toEqual(["box", "free", "other"]);
    expect(byId(bound, "free")).toMatchObject({ containerId: "box" });
    expect(hasLabel([byId(bound, "box")], bound)).toBe(true);

    const { changed } = unbindText(bound, new Set(["box"]));
    const freed = byId(changed, "free") as ExcalidrawTextElement;
    expect(freed).toMatchObject({ containerId: null, autoResize: false });
    expect(byId(changed, "box").boundElements).toEqual([]);
    expect(byId(changed, "box").height).toBe(60);
  });

  it("wraps a text in a new rectangle, just below it", () => {
    const texts = getTextsToWrap([byId(elements, "free")], elements);
    expect(texts.map(({ id }) => id)).toEqual(["free"]);
    const change = wrapInContainers(elements, ["free"]);
    const [box] = change.added;
    expect(box).toMatchObject({
      type: "rectangle",
      strokeColor: "#e03131",
      boundElements: [{ id: "free", type: "text" }],
    });
    expect(byId(change.changed, "free")).toMatchObject({
      containerId: box.id,
      textAlign: "center",
    });
    expect(apply(change).map(({ id }) => id)).toEqual([
      "box",
      "other",
      box.id,
      "free",
    ]);
  });
});
