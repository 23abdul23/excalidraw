import { describe, expect, it } from "vitest";

import { lineStep, lineToElement } from "./lines";

import type { LineDraft } from "./lines";

type Step = ["down" | "move" | "up" | "cancel", number, number];

/** runs the steps, and gives the last draft and what ended */
const run = (steps: Step[]) => {
  let draft: LineDraft | null = null;
  const ends = [];
  for (const [phase, x, y] of steps) {
    const result = lineStep(draft, phase, x, y, 5, "#000");
    draft = result.draft;
    if (result.end) {
      ends.push(result.end);
    }
  }
  return { draft, ends };
};

const tap = (x: number, y: number): Step[] => [
  ["down", x, y],
  ["up", x, y],
];

describe("lineStep", () => {
  it("draws a straight line with a drag", () => {
    const { draft, ends } = run([
      ["down", 0, 0],
      ["move", 50, 10],
      ["up", 100, 20],
    ]);
    expect(ends).toEqual([{ points: [0, 0, 100, 20], isClosed: false }]);
    expect(draft?.isDone).toBe(true);
  });

  it("follows the pen while it touches", () => {
    const { draft } = run([
      ["down", 0, 0],
      ["move", 50, 10],
    ]);
    expect(draft).toMatchObject({ points: [0, 0], pen: [50, 10] });
  });

  it("adds a point for each tap and ends on a tap on the last point", () => {
    const { ends } = run([
      ...tap(0, 0),
      ...tap(100, 0),
      ["down", 100, 50],
      ["up", 100, 100],
      ...tap(102, 101),
    ]);
    expect(ends).toEqual([
      { points: [0, 0, 100, 0, 100, 100], isClosed: false },
    ]);
  });

  it("closes the line on a tap on its first point", () => {
    const { ends } = run([
      ...tap(0, 0),
      ...tap(100, 0),
      ...tap(100, 100),
      ...tap(2, 2),
    ]);
    expect(ends).toEqual([
      { points: [0, 0, 100, 0, 100, 100, 0, 0], isClosed: true },
    ]);
  });

  it("doesn't close an arrow", () => {
    let draft: LineDraft | null = null;
    for (const [phase, x, y] of [
      ...tap(0, 0),
      ...tap(100, 0),
      ...tap(100, 100),
      ...tap(2, 2),
    ]) {
      draft = lineStep(draft, phase, x, y, 5, "#000", false).draft;
    }
    expect(draft?.points).toEqual([0, 0, 100, 0, 100, 100, 2, 2]);
  });

  it("doesn't close two points: the tap adds a point", () => {
    const { draft, ends } = run([...tap(0, 0), ...tap(100, 0), ...tap(1, 1)]);
    expect(ends).toEqual([]);
    expect(draft?.points).toEqual([0, 0, 100, 0, 1, 1]);
  });

  it("drops a single point tapped twice", () => {
    expect(run([...tap(0, 0), ...tap(1, 1)])).toEqual({
      draft: null,
      ends: [],
    });
  });

  it("drops a canceled first stroke, keeps the points placed before", () => {
    expect(
      run([
        ["down", 0, 0],
        ["cancel", 9, 9],
      ]).draft,
    ).toBeNull();
    const { draft } = run([...tap(0, 0), ["down", 50, 50], ["cancel", 50, 50]]);
    expect(draft).toMatchObject({ points: [0, 0], pen: null, isMulti: true });
  });

  it("starts a new line after one is done", () => {
    const { ends } = run([
      ["down", 0, 0],
      ["up", 100, 0],
      ["down", 0, 50],
      ["up", 100, 50],
    ]);
    expect(ends).toHaveLength(2);
  });
});

describe("lineToElement", () => {
  it("places the points from the first, round, in the colour", () => {
    const element = lineToElement(
      { points: [10, 20, 110, 20, 60, 120], isClosed: false },
      "#e03131",
    );
    expect(element).toMatchObject({
      type: "line",
      x: 10,
      y: 20,
      width: 100,
      height: 100,
      strokeColor: "#e03131",
      backgroundColor: "transparent",
      polygon: false,
      points: [
        [0, 0],
        [100, 0],
        [50, 100],
      ],
    });
    expect(element.roundness).not.toBeNull();
  });

  it("makes a closed line a polygon", () => {
    expect(
      lineToElement(
        { points: [0, 0, 100, 0, 100, 100, 0, 0], isClosed: true },
        "#000",
        "#ffc9c9",
      ),
    ).toMatchObject({ polygon: true, backgroundColor: "#ffc9c9" });
  });
});
