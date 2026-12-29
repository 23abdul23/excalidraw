import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import {
  getFrame,
  getHandleAt,
  getHandles,
  getSelectionBox,
  isInBoxes,
  isSelectable,
  lassoSelect,
  placeBar,
  select,
  withLabels,
} from "./selection";
import { setCustomTextMetricsProvider } from "@excalidraw/element";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

const elements = convertToExcalidrawElements(
  [
    { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 },
    { type: "ellipse", id: "b", x: 200, y: 0, width: 100, height: 100 },
    {
      type: "diamond",
      id: "locked",
      x: 400,
      y: 0,
      width: 100,
      height: 100,
      locked: true,
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

const run = (
  start: { x: number; y: number },
  end = start,
  { selected = [] as string[], isAdding = false, zoom = 1 } = {},
) => [
  ...select(elements, start, end, {
    zoom,
    isFinger: false,
    selectedIds: new Set(selected),
    isAdding,
  }),
];

describe("select", () => {
  it("selects what a tap hits, or nothing", () => {
    expect(run({ x: 0, y: 50 })).toEqual(["a"]);
    expect(run({ x: 0, y: 50 }, { x: 5, y: 52 })).toEqual(["a"]);
    expect(run({ x: 150, y: 50 }, undefined, { selected: ["a"] })).toEqual([]);
  });

  it("adds and removes with a tap while adding", () => {
    expect(
      run({ x: 200, y: 50 }, undefined, { selected: ["a"], isAdding: true }),
    ).toEqual(["a", "b"]);
    expect(
      run({ x: 0, y: 50 }, undefined, { selected: ["a", "b"], isAdding: true }),
    ).toEqual(["b"]);
    expect(
      run({ x: 150, y: 50 }, undefined, { selected: ["a"], isAdding: true }),
    ).toEqual(["a"]);
  });

  it("selects what is wholly inside a box, never locked elements", () => {
    expect(run({ x: -10, y: -10 }, { x: 600, y: 110 })).toEqual(["a", "b"]);
    expect(run({ x: -10, y: -10 }, { x: 250, y: 110 })).toEqual(["a"]);
    // drawn the other way round
    expect(run({ x: 310, y: 110 }, { x: 190, y: -10 })).toEqual(["b"]);
    expect(
      run(
        { x: 190, y: -10 },
        { x: 310, y: 110 },
        {
          selected: ["a"],
          isAdding: true,
        },
      ),
    ).toEqual(["a", "b"]);
  });

  it("takes a short movement for a tap, measured on the screen", () => {
    // 8 page units is a box at 2x, a tap at 1x
    expect(run({ x: 0, y: 50 }, { x: 8, y: 50 }, { zoom: 2 })).toEqual([]);
    expect(run({ x: 0, y: 50 }, { x: 8, y: 50 })).toEqual(["a"]);
  });

  it("gives the unturned box and the angle", () => {
    const turned = { ...elements[0], angle: 1 } as NonDeletedExcalidrawElement;
    expect(
      getSelectionBox(turned, new Map() as unknown as ElementsMap),
    ).toEqual([0, 0, 100, 100, 1]);
  });
});

describe("moving", () => {
  it("finds points in turned boxes", () => {
    const box: [number, number, number, number, number] = [0, 0, 100, 20, 0];
    expect(isInBoxes([box], 50, 10, 0)).toBe(true);
    expect(isInBoxes([box], 50, 30, 0)).toBe(false);
    expect(isInBoxes([box], 50, 30, 12)).toBe(true);
    // turned a quarter: it stands upright around (50, 10)
    const turned: typeof box = [0, 0, 100, 20, Math.PI / 2];
    expect(isInBoxes([turned], 50, 50, 0)).toBe(true);
    expect(isInBoxes([turned], 90, 10, 0)).toBe(false);
  });

  it("gives the labels of shapes", () => {
    const [box, label] = convertToExcalidrawElements(
      [
        {
          type: "rectangle",
          id: "box",
          x: 0,
          y: 0,
          width: 300,
          height: 100,
          label: { text: "Hi" },
        },
      ],
      { regenerateIds: false },
    ) as NonDeletedExcalidrawElement[];
    const moved = withLabels([box], (id) => (id === label.id ? label : null));
    expect(moved.map(({ id }) => id)).toEqual(["box", label.id]);
  });
});

describe("handles", () => {
  it("frames one element by its box, several by what holds them all", () => {
    expect(getFrame([])).toBeNull();
    expect(getFrame([[0, 0, 10, 10, 1]])).toEqual([0, 0, 10, 10, 1]);
    const [left, top, right, bottom, angle] = getFrame([
      [0, 0, 10, 10, 0],
      [20, 0, 40, 10, Math.PI / 2],
    ])!;
    expect([left, right, angle]).toEqual([0, 35, 0]);
    expect(top).toBeCloseTo(-5);
    expect(bottom).toBeCloseTo(15);
  });

  it("puts sides only on one element, and finds the handle touched", () => {
    const frame: [number, number, number, number, number] = [0, 0, 100, 100, 0];
    const one = getHandles(frame, 1, false);
    expect(one.map(({ type }) => type).sort()).toEqual(
      ["e", "n", "ne", "nw", "rotation", "s", "se", "sw", "w"].sort(),
    );
    expect(getHandles(frame, 1, true)).toHaveLength(5);
    // corners are 6 dp outside, the rotation handle 36 dp above that
    expect(getHandleAt(one, 108, 108, 1)).toBe("se");
    expect(getHandleAt(one, 50, -42, 1)).toBe("rotation");
    expect(getHandleAt(one, 50, 50, 1)).toBeNull();
    // zoomed in, they are nearer on the page
    expect(getHandleAt(getHandles(frame, 2, false), 103, 103, 2)).toBe("se");
  });

  it("turns the handles with the element", () => {
    const handles = getHandles([0, 0, 100, 100, Math.PI], 1, false);
    const rotation = handles.find(({ type }) => type === "rotation")!;
    expect(rotation.x).toBeCloseTo(50);
    expect(rotation.y).toBeCloseTo(142);
  });
});

describe("placeBar", () => {
  const bar = { width: 200, height: 64 };
  const view = { width: 1000, height: 800 };
  const at = { x: 0, y: 0, scale: 1 };

  it("goes above the selection, centred, or below it if there's no room", () => {
    expect(placeBar([[400, 400, 600, 500, 0]], at, bar, view)).toEqual({
      left: 400,
      top: 400 - 56 - 64,
    });
    expect(placeBar([[400, 50, 600, 100, 0]], at, bar, view)).toEqual({
      left: 400,
      top: 156,
    });
  });

  it("goes to the top when the selection fills the screen", () => {
    expect(placeBar([[0, 0, 1000, 800, 0]], at, bar, view).top).toBe(8);
  });

  it("stays on the screen, and follows the page", () => {
    expect(placeBar([[0, 400, 50, 500, 0]], at, bar, view).left).toBe(8);
    expect(
      placeBar(
        [[400, 400, 600, 500, 0]],
        { x: -100, y: -200, scale: 2 },
        bar,
        view,
      ),
    ).toEqual({ left: 792, top: 480 });
  });
});

describe("isSelectable", () => {
  it("leaves out locked elements and labels", () => {
    const [box, label] = convertToExcalidrawElements([
      {
        type: "rectangle",
        x: 0,
        y: 0,
        width: 100,
        height: 50,
        label: { text: "Hi" },
      },
    ]) as NonDeletedExcalidrawElement[];
    expect([box, label, { ...box, locked: true }].map(isSelectable)).toEqual([
      true,
      false,
      false,
    ]);
  });
});

describe("lassoSelect", () => {
  const lasso = (
    loop: number[],
    { selected = [] as string[], isAdding = false } = {},
  ) => [
    ...lassoSelect(elements, loop, {
      zoom: 1,
      isFinger: false,
      selectedIds: new Set(selected),
      isAdding,
    }),
  ];

  it("selects what the loop wholly holds, never what is locked", () => {
    // around a and b, and over the locked diamond
    const around = [-20, -20, 600, -20, 600, 120, -20, 120];
    expect(lasso(around).sort()).toEqual(["a", "b"]);
    // around a only
    expect(lasso([-20, -20, 150, -20, 150, 150, -20, 150])).toEqual(["a"]);
  });

  it("leaves out what the loop crosses", () => {
    expect(lasso([-20, -20, 50, -20, 50, 120, -20, 120])).toEqual([]);
  });

  it("adds while adding", () => {
    expect(
      lasso([180, -20, 320, -20, 320, 120, 180, 120], {
        selected: ["a"],
        isAdding: true,
      }).sort(),
    ).toEqual(["a", "b"]);
  });

  it("takes a tiny loop for a tap", () => {
    expect(lasso([0, 50, 2, 51, 1, 52])).toEqual(["a"]);
  });
});
