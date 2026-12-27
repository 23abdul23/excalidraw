import React from "react";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

import { Excalidraw } from "../index";

import { API } from "./helpers/api";
import {
  GlobalTestState,
  act,
  fireEvent,
  mockBoundingClientRect,
  render,
  restoreOriginalGetBoundingClientRect,
} from "./test-utils";

const { h } = window;

const PEN = { pointerId: 1, pointerType: "pen", button: 0, pressure: 0.3 };
const PALM = { pointerId: 2, pointerType: "touch", button: 0 };
const FINGER = { pointerId: 3, pointerType: "touch", button: 0 };

type Pointer = { pointerId: number; pointerType: string; button: number };

const at = (x: number, y: number) => ({ clientX: x, clientY: y });

const down = (pointer: Pointer, x: number, y: number) =>
  fireEvent.pointerDown(GlobalTestState.interactiveCanvas, {
    ...pointer,
    ...at(x, y),
    buttons: 1,
  });
const move = (pointer: Pointer, x: number, y: number) =>
  fireEvent.pointerMove(GlobalTestState.interactiveCanvas, {
    ...pointer,
    ...at(x, y),
    buttons: 1,
  });
const up = (pointer: Pointer, x: number, y: number) =>
  fireEvent.pointerUp(GlobalTestState.interactiveCanvas, {
    ...pointer,
    ...at(x, y),
  });
const cancel = (pointer: Pointer, x: number, y: number) =>
  fireEvent.pointerCancel(GlobalTestState.interactiveCanvas, {
    ...pointer,
    ...at(x, y),
  });

const penMoves = (from: number, to: number, y = 100) => {
  for (let x = from; x <= to; x += 10) {
    move(PEN, x, y);
  }
};

const strokes = () =>
  h.elements.filter(
    (element) => element.type === "freedraw" && !element.isDeleted,
  ) as ExcalidrawFreeDrawElement[];

/** the stroke is the straight horizontal line the pen drew, nothing else */
const expectPenStroke = (
  stroke: ExcalidrawFreeDrawElement,
  { from, to }: { from: number; to: number },
) => {
  const xs = stroke.points.map(([x]) => stroke.x + x);
  const ys = stroke.points.map(([, y]) => stroke.y + y);
  expect(Math.min(...xs)).toBeCloseTo(from, 1);
  expect(Math.max(...xs)).toBeCloseTo(to, 1);
  expect(Math.min(...ys)).toBeCloseTo(100, 1);
  expect(Math.max(...ys)).toBeCloseTo(100, 1);
};

const scroll = () => [h.state.scrollX, h.state.scrollY];

describe("palm rejection", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally={true} />);
    API.setAppState({ width: 1000, height: 800 });
    act(() => {
      h.app.setActiveTool({ type: "freedraw" });
    });
  });

  it("keeps the stroke when a touch lands during it", () => {
    const initialScroll = scroll();
    down(PEN, 100, 100);
    penMoves(110, 250);
    down(PALM, 600, 500);
    penMoves(260, 300);
    up(PEN, 300, 100);
    up(PALM, 600, 500);

    expect(strokes()).toHaveLength(1);
    expectPenStroke(strokes()[0], { from: 100, to: 300 });
    expect(scroll()).toEqual(initialScroll);
  });

  it("keeps a short stroke when a touch lands during it", () => {
    down(PEN, 100, 100);
    penMoves(110, 120);
    down(PALM, 600, 500);
    penMoves(130, 140);
    up(PEN, 140, 100);
    up(PALM, 600, 500);

    expect(strokes()).toHaveLength(1);
    expectPenStroke(strokes()[0], { from: 100, to: 140 });
  });

  it.each([
    ["lifts", up],
    ["is canceled", cancel],
  ])("ignores a touch that moves and %s before the pen", (_, end) => {
    const initialScroll = scroll();
    down(PEN, 100, 100);
    penMoves(110, 200);
    down(PALM, 600, 500);
    move(PALM, 640, 540);
    penMoves(210, 220);
    move(PALM, 650, 560);
    end(PALM, 650, 560);
    penMoves(230, 300);
    up(PEN, 300, 100);

    expect(strokes()).toHaveLength(1);
    expectPenStroke(strokes()[0], { from: 100, to: 300 });
    expect(scroll()).toEqual(initialScroll);
  });

  it("draws while a touch is already resting", () => {
    // turn pen mode on
    down(PEN, 100, 100);
    penMoves(110, 200);
    up(PEN, 200, 100);
    expect(h.state.penMode).toBe(true);

    const initialScroll = scroll();
    down(PALM, 600, 500);
    down(PEN, 300, 100);
    penMoves(310, 400);
    move(PALM, 610, 510);
    penMoves(410, 500);
    up(PEN, 500, 100);

    expect(strokes()).toHaveLength(2);
    expectPenStroke(strokes()[1], { from: 300, to: 500 });
    expect(scroll()).toEqual(initialScroll);

    // and again, with the same touch still resting
    down(PEN, 600, 100);
    penMoves(610, 700);
    up(PEN, 700, 100);
    up(PALM, 610, 510);

    expect(strokes()).toHaveLength(3);
    expectPenStroke(strokes()[2], { from: 600, to: 700 });
    expect(scroll()).toEqual(initialScroll);
  });

  it("is a single undo step", () => {
    down(PEN, 100, 100);
    penMoves(110, 200);
    down(PALM, 600, 500);
    up(PALM, 600, 500);
    penMoves(210, 300);
    up(PEN, 300, 100);

    expect(API.getUndoStack()).toHaveLength(1);
  });

  it.each([
    ["the pen lifted", up],
    ["the pen was canceled", cancel],
  ])("pans with two fingers once %s", (_, endPen) => {
    down(PEN, 100, 100);
    penMoves(110, 200);
    down(PALM, 600, 500);
    endPen(PEN, 200, 100);
    up(PALM, 600, 500);

    const [scrollX] = scroll();
    down(PALM, 300, 300);
    down(FINGER, 500, 300);
    move(PALM, 340, 300);
    move(FINGER, 540, 300);
    up(PALM, 340, 300);
    up(FINGER, 540, 300);

    expect(scroll()[0]).toBeGreaterThan(scrollX);
    // nothing is left of the fingers: the pen draws again
    const { length } = strokes();
    down(PEN, 100, 100);
    penMoves(110, 200);
    up(PEN, 200, 100);
    expect(strokes()).toHaveLength(length + 1);
  });

  it("doesn't ignore touches once the user turned pen mode off", () => {
    down(PEN, 100, 100);
    penMoves(110, 200);
    up(PEN, 200, 100);
    act(() => h.app.togglePenMode(false));

    down(FINGER, 300, 100);
    for (let x = 310; x <= 450; x += 10) {
      move(FINGER, x, 100);
    }
    up(FINGER, 450, 100);

    expect(strokes()).toHaveLength(2);
  });
});

describe("pen mode button", () => {
  const penModeButton = () =>
    GlobalTestState.renderResult.container.querySelectorAll(
      ".ToolIcon__penMode",
    );

  afterEach(() => {
    restoreOriginalGetBoundingClientRect();
  });

  it.each([
    ["tablet", 820, 1100],
    ["desktop", 1600, 1000],
    ["phone", 400, 800],
  ])("shows on a %s only once a pen was used", async (_, width, height) => {
    mockBoundingClientRect({ width, height });
    await render(<Excalidraw />);
    act(() => h.app.refreshEditorInterface());
    act(() => h.app.setActiveTool({ type: "selection" }));
    expect(h.app.editorInterface.formFactor).toBe(_);
    expect(penModeButton()).toHaveLength(0);

    down(PEN, 300, 300);
    up(PEN, 300, 300);

    // with the selection tool and nothing selected
    expect(h.state.selectedElementIds).toEqual({});
    expect(penModeButton()).toHaveLength(1);
  });
});
