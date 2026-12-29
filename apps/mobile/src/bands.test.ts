import { describe, expect, it } from "vitest";

import {
  getBandsBetween,
  getBandsToCache,
  getPageLayout,
  getUnion,
  HOME,
} from "./bands";

describe("getBandsBetween", () => {
  it("includes the bands that are only touched, also above 0", () => {
    expect(getBandsBetween(-50, 90, 100)).toEqual([-1, 0]);
    expect(getBandsBetween(99, 100, 100)).toEqual([0, 1]);
    expect(getBandsBetween(250, 480, 100)).toEqual([2, 3, 4]);
  });
});

describe("getBandsToCache", () => {
  it("takes the visible bands first, then the nearest", () => {
    expect(getBandsToCache(350, 520, 100, 0, 100, 7)).toEqual([
      3, 4, 5, 6, 2, 7, 1,
    ]);
  });

  it("stays on the page", () => {
    expect(getBandsToCache(0, 150, 100, 0, 3, 10)).toEqual([0, 1, 2, 3]);
    expect(getBandsToCache(300, 390, 100, 0, 3, 10)).toEqual([3, 2, 1, 0]);
    expect(getBandsToCache(-250, -150, 100, -3, 0, 10)).toEqual([
      -3, -2, -1, 0,
    ]);
  });

  it("never exceeds the limit, also when more is visible", () => {
    expect(getBandsToCache(0, 950, 100, 0, 100, 5)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("getPageLayout", () => {
  const view = { width: 1400, height: 900 };

  it("keeps the old page for a note within it, with a screen around it", () => {
    const { content, page, minScale } = getPageLayout(
      { ...HOME, top: 20, bottom: 950 },
      view,
      100,
      24,
    );
    expect(content).toEqual({ left: 0, top: 0, right: 1000, bottom: 1000 });
    expect(page).toEqual({ left: -1400, top: -900, right: 2400, bottom: 2000 });
    // the whole note fits at 90%
    expect(minScale).toBe(0.9);
  });

  it("grows sideways and upwards in whole steps", () => {
    const { content, page } = getPageLayout(
      { left: -120, top: -230, right: 1600, bottom: 300 },
      view,
      100,
      24,
    );
    expect(content).toEqual({
      left: -500,
      top: -300,
      right: 2000,
      bottom: 300,
    });
    expect(page).toEqual({
      left: -1900,
      top: -1200,
      right: 3400,
      bottom: 1300,
    });
  });

  it("zooms out to fit the content, as far as the bands in memory allow", () => {
    const wide = getPageLayout(
      { left: 0, top: 0, right: 7000, bottom: 500 },
      view,
      256,
      24,
    );
    expect(wide.minScale).toBe(0.2);
    // 23 bands of 100 hold 900 at 900 / 2300
    const tall = getPageLayout(
      { left: 0, top: 0, right: 1000, bottom: 9000 },
      view,
      100,
      24,
    );
    expect(tall.minScale).toBeCloseTo(900 / 2300);
    // before the view is known
    expect(getPageLayout(HOME, { width: 0, height: 0 }, 100, 24).minScale).toBe(
      0.1,
    );
  });
});

describe("getUnion", () => {
  it("holds both", () => {
    expect(
      getUnion(
        { left: 0, top: 5, right: 10, bottom: 20 },
        { left: -3, top: 8, right: 4, bottom: 30 },
      ),
    ).toEqual({ left: -3, top: 5, right: 10, bottom: 30 });
  });
});
