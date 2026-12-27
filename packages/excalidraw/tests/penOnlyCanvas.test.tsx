import React from "react";

import { Excalidraw } from "../index";

import { API } from "./helpers/api";
import { GlobalTestState, act, fireEvent, render, screen } from "./test-utils";

const { h } = window;

type Pointer = { pointerId: number; pointerType: string };
type Point = readonly [number, number];

const PEN = { pointerId: 1, pointerType: "pen" };
const MOUSE = { pointerId: 5, pointerType: "mouse" };
const PALM = { pointerId: 2, pointerType: "touch" };
const FINGER = { pointerId: 3, pointerType: "touch" };
const FINGER_2 = { pointerId: 4, pointerType: "touch" };

const canvas = () => GlobalTestState.interactiveCanvas;

/** touches that are down, to send the touch events which follow the pointer
 * events of a real touch */
const touches = new Map<number, Point>();

const touchEvent = (type: "touchStart" | "touchEnd") =>
  fireEvent[type](canvas(), {
    touches: Array.from(touches, ([identifier, [clientX, clientY]]) => ({
      identifier,
      target: canvas(),
      clientX,
      clientY,
    })),
  });

const init = (pointer: Pointer, [clientX, clientY]: Point) => ({
  ...pointer,
  button: 0,
  clientX,
  clientY,
});

const down = (pointer: Pointer, point: Point) => {
  fireEvent.pointerDown(canvas(), { ...init(pointer, point), buttons: 1 });
  if (pointer.pointerType === "touch") {
    touches.set(pointer.pointerId, point);
    touchEvent("touchStart");
  }
};
const move = (pointer: Pointer, point: Point) =>
  fireEvent.pointerMove(canvas(), { ...init(pointer, point), buttons: 1 });
const lift = (
  pointer: Pointer,
  point: Point,
  type: "pointerUp" | "pointerCancel" = "pointerUp",
) => {
  fireEvent[type](canvas(), init(pointer, point));
  if (touches.delete(pointer.pointerId)) {
    touchEvent("touchEnd");
  }
};
const drag = (pointer: Pointer, from: Point, to: Point) => {
  down(pointer, from);
  for (const progress of [0.25, 0.5, 0.75, 1]) {
    move(pointer, [
      from[0] + (to[0] - from[0]) * progress,
      from[1] + (to[1] - from[1]) * progress,
    ]);
  }
  lift(pointer, to);
};
const tap = (pointer: Pointer, point: Point) => {
  down(pointer, point);
  lift(pointer, point);
};

const contextMenuEvent = (pointer: Pointer, [clientX, clientY]: Point) => {
  const event = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX,
    clientY,
  });
  Object.assign(event, pointer);
  fireEvent(canvas(), event);
};

const selectedIds = () => Object.keys(h.state.selectedElementIds).sort();
const select = (count: number) =>
  API.setSelectedElements(
    h.app.scene.getNonDeletedElements().slice(0, count) as Parameters<
      typeof API.setSelectedElements
    >[0],
  );
const viewport = () => ({
  x: h.state.scrollX,
  y: h.state.scrollY,
  zoom: h.state.zoom.value,
});
/** everything a stray touch could change */
const snapshot = () => ({
  elements: JSON.stringify(h.elements),
  selected: selectedIds(),
  tool: h.state.activeTool.type,
  viewport: viewport(),
  undo: API.getUndoStack().length,
});

const ON_A: Point = [150, 150];
const EMPTY: Point = [700, 600];

const setup = async (props: { diagramTools?: boolean }, penMode = true) => {
  await render(<Excalidraw {...props} handleKeyboardGlobally />);
  API.setElements(
    ["A", "B"].map((id, index) =>
      API.createElement({
        type: "rectangle",
        id,
        x: 100 + index * 200,
        y: 100,
        width: 100,
        height: 100,
        backgroundColor: "#ffffff",
      }),
    ),
  );
  API.setAppState({ width: 1000, height: 800, penMode, penDetected: true });
  // a tap of the previous test isn't the first of a double tap
  (h.app.constructor as unknown as { resetTapTwice(): void }).resetTapTwice();
};

const expectNoGesture = () => {
  expect(h.state.selectionElement).toBeNull();
  expect(h.state.newElement).toBeNull();
  expect(h.state.editingTextElement).toBeNull();
  expect(h.state.contextMenu).toBeNull();
  expect(h.app.lassoTrail.hasCurrentTrail).toBe(false);
};

beforeEach(() => {
  localStorage.clear();
  touches.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("diagram tools in pen mode", () => {
  beforeEach(() => setup({ diagramTools: true }));

  it.each([
    "selection",
    "lasso",
    "text",
    "arrow",
    "rectangle",
    "freedraw",
    "eraser",
    "hand",
  ] as const)("a palm changes nothing with the %s tool", (type) => {
    act(() => h.app.setActiveTool({ type }));
    select(2);
    const before = snapshot();

    tap(PALM, EMPTY);
    tap(PALM, ON_A);
    expect(snapshot()).toEqual(before);
    expectNoGesture();

    if (type !== "hand") {
      drag(PALM, ON_A, [250, 300]);
      drag(PALM, EMPTY, [50, 50]);
      expect(snapshot()).toEqual(before);
      expectNoGesture();
    }
  });

  it("a touch neither selects, resizes nor draws a selection box", () => {
    tap(FINGER, ON_A);
    expect(selectedIds()).toEqual([]);

    down(FINGER, EMPTY);
    move(FINGER, [50, 50]);
    expectNoGesture();
    lift(FINGER, [50, 50]);
    expect(selectedIds()).toEqual([]);

    select(1);
    const before = snapshot();
    // around the bottom right corner
    for (const offset of [0, 4, 8, 12]) {
      drag(FINGER, [200 + offset, 200 + offset], [300, 300]);
    }
    expect(snapshot()).toEqual(before);
  });

  it("keeps what the pen selected when the palm lands after it lifts", () => {
    drag(PEN, [50, 50], [450, 250]);
    expect(selectedIds()).toEqual(["A", "B"]);

    tap(PALM, EMPTY);
    expect(selectedIds()).toEqual(["A", "B"]);

    // and the pen still moves it
    drag(PEN, ON_A, [170, 190]);
    expect(h.elements[0]).toMatchObject({ x: 120, y: 140 });
    expect(h.elements[1]).toMatchObject({ x: 320, y: 140 });
  });

  it("a double tap doesn't edit, a pen double-click does", () => {
    tap(FINGER, ON_A);
    fireEvent.click(canvas(), init(FINGER, ON_A));
    tap(FINGER, ON_A);
    fireEvent.click(canvas(), init(FINGER, ON_A));
    // the browser's own, which follows a double tap as well
    fireEvent.doubleClick(canvas(), init(FINGER, ON_A));
    expect(h.state.editingTextElement).toBeNull();
    expect(h.elements).toHaveLength(2);

    tap(PEN, ON_A);
    fireEvent.click(canvas(), init(PEN, ON_A));
    tap(PEN, ON_A);
    fireEvent.click(canvas(), init(PEN, ON_A));
    fireEvent.doubleClick(canvas(), init(PEN, ON_A));
    expect(h.state.editingTextElement).not.toBeNull();
  });

  it("a resting touch doesn't open the context menu", () => {
    vi.useFakeTimers();
    down(PALM, ON_A);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    contextMenuEvent(PALM, ON_A);
    expect(h.state.contextMenu).toBeNull();
    expect(selectedIds()).toEqual([]);
    lift(PALM, ON_A);
  });

  it("a touch doesn't move the point of an arrow placed by clicks", () => {
    act(() => h.app.setActiveTool({ type: "arrow" }));
    // (a touch screen draws a short arrow instead)
    drag(MOUSE, [150, 400], [150, 400]);
    move(MOUSE, [300, 400]);
    expect(h.state.multiElement).not.toBeNull();
    const before = JSON.stringify(h.state.multiElement!.points);

    drag(PALM, EMPTY, [600, 700]);
    expect(JSON.stringify(h.state.multiElement!.points)).toBe(before);
  });

  it("pans with two fingers which land one after the other", () => {
    select(1);
    const before = snapshot();
    down(FINGER, [300, 300]);
    move(FINGER, [305, 305]);
    down(FINGER_2, [500, 300]);
    move(FINGER, [345, 305]);
    move(FINGER_2, [540, 300]);
    lift(FINGER, [345, 305]);
    move(FINGER_2, [600, 400]);
    lift(FINGER_2, [600, 400]);

    expect(h.state.scrollX).toBeGreaterThan(before.viewport.x);
    // the selection stays
    expect({ ...snapshot(), viewport: null }).toEqual({
      ...before,
      viewport: null,
    });
  });

  it("zooms with two fingers", () => {
    down(FINGER, [400, 300]);
    down(FINGER_2, [500, 300]);
    move(FINGER, [300, 300]);
    move(FINGER_2, [600, 300]);
    lift(FINGER_2, [600, 300]);
    lift(FINGER, [300, 300]);
    expect(h.state.zoom.value).toBeCloseTo(3, 1);
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "isn't stuck after a resting palm and a finger (%s)",
    (end) => {
      down(PALM, EMPTY);
      down(FINGER, [300, 300]);
      move(FINGER, [320, 320]);
      lift(FINGER, [320, 320], end);
      // a single touch left: nothing moves
      const rest = viewport();
      move(PALM, [710, 610]);
      expect(viewport()).toEqual(rest);
      lift(PALM, [710, 610], end);

      drag(FINGER, [300, 300], [400, 400]);
      expect(viewport()).toEqual(rest);

      down(FINGER, [300, 300]);
      down(FINGER_2, [500, 300]);
      move(FINGER, [340, 300]);
      move(FINGER_2, [540, 300]);
      lift(FINGER, [340, 300]);
      lift(FINGER_2, [540, 300]);
      expect(viewport().x).toBeGreaterThan(rest.x);

      act(() => h.app.setActiveTool({ type: "freedraw" }));
      drag(PEN, [100, 500], [300, 500]);
      expect(h.elements.at(-1)!.type).toBe("freedraw");
    },
  );

  it("two fingers go on when a third touch lifts", () => {
    down(FINGER, [300, 300]);
    down(FINGER_2, [500, 300]);
    down(PALM, EMPTY);
    move(FINGER, [310, 300]);
    lift(PALM, EMPTY);
    const { x, zoom } = viewport();
    move(FINGER, [350, 300]);
    move(FINGER_2, [540, 300]);
    expect(viewport().x).toBeGreaterThan(x);
    // from where they are, without a jump
    expect(viewport().zoom).toBeCloseTo(zoom, 1);
    lift(FINGER, [350, 300]);
    lift(FINGER_2, [540, 300]);
  });

  it("the pen takes over from a resting touch", () => {
    down(PALM, EMPTY);
    drag(PEN, [50, 50], [450, 250]);
    expect(selectedIds()).toEqual(["A", "B"]);
    move(PALM, [710, 610]);
    lift(PALM, [710, 610]);
    expect(selectedIds()).toEqual(["A", "B"]);
  });

  it("the hand tool still pans with one finger", () => {
    act(() => h.app.setActiveTool({ type: "hand" }));
    drag(FINGER, EMPTY, [800, 600]);
    expect(h.state.scrollX).toBeGreaterThan(0);
  });

  it("the toolbar works with a finger", () => {
    const button = screen.getByTestId("toolbar-lasso");
    fireEvent.pointerDown(button, init(FINGER, [0, 0]));
    fireEvent.pointerUp(button, init(FINGER, [0, 0]));
    fireEvent.click(button);
    expect(h.state.activeTool.type).toBe("lasso");
  });

  it("a held pen opens the context menu, unless it is dragging", () => {
    down(PEN, ON_A);
    move(PEN, [152, 151]);
    contextMenuEvent(PEN, ON_A);
    expect(h.state.contextMenu).not.toBeNull();
    lift(PEN, ON_A);
    API.setAppState({ contextMenu: null });

    for (const from of [ON_A, EMPTY]) {
      const to: Point = [from[0] - 60, from[1] - 60];
      down(PEN, from);
      move(PEN, to);
      contextMenuEvent(PEN, to);
      expect(h.state.contextMenu).toBeNull();
      lift(PEN, to);
    }
  });

  it("touch selects again once pen mode is turned off", () => {
    act(() => h.app.togglePenMode(false));
    tap(FINGER, ON_A);
    expect(selectedIds()).toEqual(["A"]);
    tap(FINGER, EMPTY);
    expect(selectedIds()).toEqual([]);
  });
});

describe.each([
  ["Normal mode, pen mode on", {}, true],
  ["Normal mode, pen mode off", {}, false],
  ["diagram tools, pen mode off", { diagramTools: true }, false],
] as const)("touch as usual: %s", (_, props, penMode) => {
  beforeEach(() => setup(props, penMode));

  it("selects, deselects and moves", () => {
    tap(FINGER, ON_A);
    expect(selectedIds()).toEqual(["A"]);
    tap(FINGER, EMPTY);
    expect(selectedIds()).toEqual([]);
    drag(FINGER, ON_A, [170, 190]);
    expect(h.elements[0]).toMatchObject({ x: 120, y: 140 });
  });

  it("box-selects", () => {
    drag(FINGER, [50, 50], [450, 250]);
    expect(selectedIds()).toEqual(["A", "B"]);
  });

  it("opens the context menu with a long press", () => {
    vi.useFakeTimers();
    down(FINGER, ON_A);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(h.state.contextMenu).not.toBeNull();
    lift(FINGER, ON_A);
  });

  it("edits with a double tap", () => {
    tap(FINGER, ON_A);
    tap(FINGER, ON_A);
    expect(h.state.editingTextElement).not.toBeNull();
  });

  it("pans with two fingers", () => {
    down(FINGER, [300, 300]);
    down(FINGER_2, [500, 300]);
    move(FINGER, [340, 300]);
    move(FINGER_2, [540, 300]);
    lift(FINGER, [340, 300]);
    lift(FINGER_2, [540, 300]);
    expect(h.state.scrollX).toBeGreaterThan(0);
  });
});
