import { describe, expect, it } from "vitest";

import { getBandsBetween, getBandsToCache } from "./bands";

describe("getBandsBetween", () => {
  it("includes the bands that are only touched, and none above the page", () => {
    expect(getBandsBetween(-50, 90, 100)).toEqual([0]);
    expect(getBandsBetween(99, 100, 100)).toEqual([0, 1]);
    expect(getBandsBetween(250, 480, 100)).toEqual([2, 3, 4]);
  });
});

describe("getBandsToCache", () => {
  it("takes the visible bands first, then the nearest", () => {
    expect(getBandsToCache(350, 520, 100, 100, 7)).toEqual([
      3, 4, 5, 6, 2, 7, 1,
    ]);
  });

  it("stays on the page", () => {
    expect(getBandsToCache(0, 150, 100, 4, 10)).toEqual([0, 1, 2, 3]);
    expect(getBandsToCache(300, 390, 100, 4, 10)).toEqual([3, 2, 1, 0]);
  });

  it("never exceeds the limit, also when more is visible", () => {
    expect(getBandsToCache(0, 950, 100, 100, 5)).toEqual([0, 1, 2, 3, 4]);
  });
});
