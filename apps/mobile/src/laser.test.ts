import { describe, expect, it } from "vitest";

import {
  addLaserPoint,
  getLaserSizes,
  LASER_DECAY_TIME,
  pruneLaser,
} from "./laser";

describe("the laser trail", () => {
  it("keeps the points of one stroke in order", () => {
    let trail: number[] = [];
    trail = addLaserPoint(trail, 0, 0, 0, true);
    trail = addLaserPoint(trail, 10, 5, 16, false);
    expect(trail).toEqual([0, 0, 0, 10, 5, 16]);
  });

  it("separates strokes, so they aren't joined", () => {
    let trail = addLaserPoint([], 0, 0, 0, true);
    trail = addLaserPoint(trail, 50, 50, 100, true);
    expect(trail.slice(3, 6).every(Number.isNaN)).toBe(true);
    expect(trail.slice(6)).toEqual([50, 50, 100]);
  });

  it("drops what has faded, and the separator before what is left", () => {
    let trail = addLaserPoint([], 0, 0, 0, true);
    trail = addLaserPoint(trail, 50, 50, 100, true);
    expect(pruneLaser(trail, LASER_DECAY_TIME + 1)).toEqual([50, 50, 100]);
    expect(pruneLaser(trail, LASER_DECAY_TIME + 200)).toEqual([]);
  });

  it("is widest at the pen, and thinner the older a point is", () => {
    const trail: number[] = [];
    for (let i = 0; i < 60; i++) {
      trail.push(i, 0, i * 10);
    }
    const sizes = getLaserSizes(trail, 590);
    expect(sizes[59]).toBeCloseTo(1);
    expect(sizes[0]).toBe(0);
    expect(sizes[40]).toBeGreaterThan(sizes[20]);
    expect(getLaserSizes(trail, 590 + LASER_DECAY_TIME)[59]).toBe(0);
  });

  it("tapers each stroke toward its own start", () => {
    let trail = addLaserPoint([], 0, 0, 0, true);
    trail = addLaserPoint(trail, 1, 0, 0, false);
    trail = addLaserPoint(trail, 9, 9, 0, true);
    const sizes = getLaserSizes(trail, 0);
    // (the pen of the first stroke was 0 points from its end)
    expect(sizes[1]).toBeCloseTo(1);
    expect(sizes[2]).toBe(0);
    expect(sizes[3]).toBeCloseTo(1);
  });
});

it("draws a point newer than the frame time at full width", () => {
  expect(getLaserSizes([5, 5, 1000], 0)[0]).toBeCloseTo(1);
});
