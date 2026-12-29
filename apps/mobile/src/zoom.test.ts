import { describe, expect, it } from "vitest";

import { fitBounds, isAnyVisible, stepScale, zoomAround } from "./zoom";

const view = { width: 1000, height: 600 };

describe("zoomAround", () => {
  it("keeps the point at the centre of the view", () => {
    const before = { x: -200, y: 100, scale: 1 };
    const after = zoomAround(before, view, 2);
    // page point at the centre: (500 + 200) / 1, (300 - 100) / 1
    expect((500 - after.x) / after.scale).toBe(700);
    expect((300 - after.y) / after.scale).toBe(200);
    expect(after.scale).toBe(2);
  });
});

describe("stepScale", () => {
  it("goes in whole steps of 10%", () => {
    expect(stepScale(1, 1, 0.1)).toBe(1.1);
    expect(stepScale(1, -1, 0.1)).toBe(0.9);
    expect(stepScale(0.37, 1, 0.1)).toBe(0.4);
    expect(stepScale(0.37, -1, 0.1)).toBe(0.3);
    expect(stepScale(0.3, -1, 0.1)).toBe(0.2);
  });

  it("stays within the limits", () => {
    expect(stepScale(0.3, -1, 0.25)).toBe(0.25);
    expect(stepScale(10, 1, 0.1)).toBe(10);
  });
});

describe("fitBounds", () => {
  it("centres the bounds, as large as fits", () => {
    const position = fitBounds(
      { left: 100, top: 100, right: 300, bottom: 200 },
      view,
      0.1,
      10,
    );
    // the width limits it: (1000 - 48) / 200
    expect(position.scale).toBeCloseTo(4.76);
    expect(position.x + 200 * position.scale).toBeCloseTo(500);
    expect(position.y + 150 * position.scale).toBeCloseTo(300);
  });

  it("keeps to the limits", () => {
    const bounds = { left: 0, top: 0, right: 10, bottom: 10 };
    expect(fitBounds(bounds, view, 0.1, 1).scale).toBe(1);
    const huge = { left: 0, top: 0, right: 100000, bottom: 10 };
    expect(fitBounds(huge, view, 0.2, 1).scale).toBe(0.2);
  });
});

describe("isAnyVisible", () => {
  const position = { x: -1000, y: 0, scale: 2 };
  // shows the page from 500, 0 to 1000, 300

  it("finds bounds partly on the screen", () => {
    expect(
      isAnyVisible(
        [{ left: 900, top: 250, right: 1200, bottom: 400 }],
        position,
        view,
      ),
    ).toBe(true);
  });

  it("finds nothing when all is off the screen", () => {
    expect(
      isAnyVisible(
        [
          { left: 0, top: 0, right: 499, bottom: 300 },
          { left: 600, top: 301, right: 700, bottom: 400 },
        ],
        position,
        view,
      ),
    ).toBe(false);
  });
});
