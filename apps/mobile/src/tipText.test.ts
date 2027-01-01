import { describe, expect, it } from "vitest";

import { arrayToMap } from "@excalidraw/common";
import {
  convertToExcalidrawElements,
  LinearElementEditor,
  setCustomTextMetricsProvider,
  syncInvalidIndices,
} from "@excalidraw/element";

import { pointFrom } from "@excalidraw/math";

import type { LocalPoint } from "@excalidraw/math";
import type {
  ExcalidrawArrowElement,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import {
  addTipText,
  getKnobPoint,
  getTipEnds,
  getTipKnobAt,
  getTipTextBox,
} from "./tipText";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const elements = syncInvalidIndices(
  convertToExcalidrawElements(
    [
      {
        type: "arrow",
        id: "right",
        x: 0,
        y: 0,
        points: [pointFrom<LocalPoint>(0, 0), pointFrom<LocalPoint>(100, 0)],
        strokeColor: "#1971c2",
      },
      {
        type: "arrow",
        id: "up",
        x: 300,
        y: 300,
        points: [pointFrom<LocalPoint>(0, 0), pointFrom<LocalPoint>(10, -100)],
      },
      { type: "rectangle", id: "box", x: 500, y: 0, width: 50, height: 50 },
      {
        type: "arrow",
        id: "bound",
        x: 400,
        y: 25,
        points: [pointFrom<LocalPoint>(0, 0), pointFrom<LocalPoint>(98, 0)],
        end: { id: "box" },
      },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[],
);
const byId = (list: readonly NonDeletedExcalidrawElement[], id: string) =>
  list.find((element) => element.id === id)!;
const map = arrayToMap(elements);

describe("getTipEnds", () => {
  it("gives both free ends of one selected arrow, pointing outwards", () => {
    expect(getTipEnds([byId(elements, "right")], map)).toEqual([
      { startOrEnd: "end", x: 100, y: 0, dx: 1, dy: 0 },
      { startOrEnd: "start", x: 0, y: 0, dx: -1, dy: 0 },
    ]);
  });

  it("skips a bound end, and offers nothing for other selections", () => {
    const bound = byId(elements, "bound");
    expect((bound as ExcalidrawArrowElement).endBinding).not.toBeNull();
    expect(getTipEnds([bound], map).map((end) => end.startOrEnd)).toEqual([
      "start",
    ]);
    expect(getTipEnds([byId(elements, "box")], map)).toEqual([]);
    expect(
      getTipEnds([byId(elements, "right"), byId(elements, "up")], map),
    ).toEqual([]);
    expect(
      getTipEnds([{ ...byId(elements, "right"), locked: true }], map),
    ).toEqual([]);
  });
});

describe("knobs", () => {
  it("sit a fixed screen distance past the tip, and are hit there", () => {
    const ends = getTipEnds([byId(elements, "right")], map);
    expect(getKnobPoint(ends[0], 2)).toEqual({ x: 120, y: 0 });
    expect(getTipKnobAt(ends, 121, 3, 2)).toBe("end");
    expect(getTipKnobAt(ends, -20, 0, 2)).toBe("start");
    expect(getTipKnobAt(ends, 50, 0, 2)).toBeNull();
    expect(getTipKnobAt([], 120, 0, 2)).toBeNull();
  });
});

describe("addTipText", () => {
  it("adds a text to the right of the tip, bound there; the arrow stays", () => {
    const { added, changed } = addTipText(elements, "right", "end", "Hi");
    expect(added).toHaveLength(1);
    const text = added[0] as ExcalidrawTextElement;
    const arrow = byId(changed, "right") as ExcalidrawArrowElement;
    expect(text).toMatchObject({
      type: "text",
      text: "Hi",
      textAlign: "left",
      verticalAlign: "middle",
      strokeColor: "#1971c2",
      boundElements: [{ id: "right", type: "arrow" }],
    });
    expect(arrow.endBinding).toMatchObject({
      elementId: text.id,
      mode: "orbit",
    });
    // (its left side's middle at the tip, a gap away)
    expect(text.x).toBeGreaterThan(100);
    expect(text.x).toBeLessThan(110);
    expect(text.y + text.height / 2).toBeCloseTo(0);
    const tip = LinearElementEditor.getPointAtIndexGlobalCoordinates(
      arrow,
      -1,
      arrayToMap([...changed, ...added]),
    );
    expect(tip[0]).toBeCloseTo(100);
    expect(tip[1]).toBeCloseTo(0);
    // on top, with an index
    expect(text.index! > byId(elements, "bound").index!).toBe(true);
  });

  it("adds a text above an arrow pointing up", () => {
    const { added } = addTipText(elements, "up", "end", "Top");
    const text = added[0] as ExcalidrawTextElement;
    expect(text).toMatchObject({
      textAlign: "center",
      verticalAlign: "bottom",
    });
    expect(text.y + text.height).toBeLessThan(200);
    expect(text.x + text.width / 2).toBeCloseTo(310, -0.5);
  });

  it("adds nothing for only spaces", () => {
    expect(addTipText(elements, "right", "end", "  \n")).toEqual({
      added: [],
      changed: [],
    });
  });
});

describe("getTipTextBox", () => {
  it("places the field at the tip, growing away from the arrow", () => {
    expect(getTipTextBox(byId(elements, "right"), "end", map)).toMatchObject({
      textAlign: "left",
      width: undefined,
    });
    const start = getTipTextBox(byId(elements, "right"), "start", map)!;
    expect(start.textAlign).toBe("right");
    expect(start.x + start.width!).toBeLessThan(0);
    const up = getTipTextBox(byId(elements, "up"), "end", map)!;
    expect(up.textAlign).toBe("center");
    expect(up.x + up.width! / 2).toBeCloseTo(310, -0.5);
    expect(getTipTextBox(byId(elements, "box"), "end", map)).toBeNull();
  });
});
