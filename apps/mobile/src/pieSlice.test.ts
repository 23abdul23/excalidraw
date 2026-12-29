import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it, vi } from "vitest";

import {
  dragArcSide,
  getArcHandles,
  getSelectedEllipse,
  isSlice,
  setArc,
  toPieSlice,
} from "./pieSlice";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { getArcHandleAt } = await import("./render/drawArcHandles");

import type {
  ExcalidrawEllipseElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Ellipse = NonDeleted<ExcalidrawEllipseElement>;

const make = () =>
  convertToExcalidrawElements(
    [{ type: "ellipse", id: "e", x: 0, y: 0, width: 200, height: 100 }],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];

describe("pie slices", () => {
  it("makes a wedge, drags its sides, and makes it whole again", () => {
    const elements = make();
    const ellipse = getSelectedEllipse(elements)!;
    expect(isSlice(ellipse)).toBe(false);
    expect(getArcHandles(ellipse)).toBe(null);
    const [slice] = toPieSlice(elements, ellipse) as Ellipse[];
    expect(slice.arc?.sweep).toBeCloseTo(0.35 * Math.PI * 2);
    // it starts at 12 o'clock
    const handles = getArcHandles(slice)!;
    expect(handles.start.x).toBeCloseTo(100);
    expect(handles.start.y).toBeCloseTo(0);
    expect(getArcHandleAt(handles, 100, 3, 1)).toBe("start");
    expect(getArcHandleAt(handles, 100, 50, 1)).toBe(null);
    // the end to 6 o'clock: half the ellipse
    const [half] = dragArcSide([slice], slice, "end", {
      x: 100,
      y: 120,
    }) as Ellipse[];
    expect(half.arc?.start).toBeCloseTo(slice.arc!.start);
    expect(half.arc?.sweep).toBeCloseTo(Math.PI);
    // the start to 3 o'clock: the end stays
    const [quarter] = dragArcSide([half], half, "start", {
      x: 250,
      y: 50,
    }) as Ellipse[];
    expect(quarter.arc?.start).toBeCloseTo(0);
    expect(quarter.arc?.sweep).toBeCloseTo(Math.PI / 2);
    const [whole] = setArc([quarter], quarter, null);
    expect(isSlice(whole)).toBe(false);
  });
});
