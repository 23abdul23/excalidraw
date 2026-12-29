// The first view of a note, with the limits of PenView.kt (moveTo, minX, maxX,
// minY, maxY) written again here, in dp: Kotlin isn't tested off the device.
import { describe, expect, it } from "vitest";

import { getPageLayout, HOME } from "./bands";

import type { Bounds } from "./bands";

const BAND = 256;
const view = { width: 1400, height: 850 };

/** PenView's props */
type Page = {
  left: number;
  top: number;
  width: number;
  height: number;
  minScale: number;
};

/** where PenView puts the point 0, 0 when it first gets its size */
const FIRST_VIEW = { x: (view.width - 1000) / 2, y: 0, scale: 1 };

/** PenView's moveTo: the position, kept within the page */
const limit = ({ x, y, scale }: typeof FIRST_VIEW, page: Page) => {
  const s = Math.max(scale, page.minScale);
  const { width } = page;
  const maxX = Math.max((view.width - width * s) / 2, 0) - page.left * s;
  const minX = Math.min(view.width - (page.left + width) * s, maxX);
  const maxY = -page.top * s;
  const minY = Math.min(view.height - (page.top + page.height) * s, maxY);
  return {
    x: Math.min(Math.max(x, minX), maxX),
    y: Math.min(Math.max(y, minY), maxY),
    scale: s,
  };
};

const layout = (elements: Bounds, size: typeof view): Page => {
  const { page, minScale } = getPageLayout(elements, size, BAND, 24);
  return {
    left: page.left,
    top: page.top,
    width: page.right - page.left,
    height: page.bottom - page.top,
    minScale,
  };
};

/** whether the content's top left corner is on the screen */
const showsContent = ({ x, y }: typeof FIRST_VIEW) =>
  x >= 0 && x < view.width && y >= 0 && y < view.height;

// a note with content at x, y >= 0, as the gallery's parts
const NOTE = { left: 20, top: 30, right: 980, bottom: 700 };

describe("the first view of a note", () => {
  // the editor renders without a size, then with it, then with the note shown
  const pages = [
    layout(HOME, { width: 0, height: 0 }),
    layout(HOME, view),
    layout(NOTE, view),
  ];

  it("shows the content when the page's limits change together", () => {
    let position = limit(FIRST_VIEW, pages[0]);
    for (const page of pages.slice(1)) {
      position = limit(position, page);
    }
    // (-0 is 0)
    expect([position.x, position.y + 0, position.scale]).toEqual([
      FIRST_VIEW.x,
      FIRST_VIEW.y,
      FIRST_VIEW.scale,
    ]);
    expect(showsContent(position)).toBe(true);
  });

  // the bug of F15 (a958e822 to c8615097): each prop's setter kept the page
  // within the limits as they were then, pageLeft before pageWidth
  it("would lose it if each limit were applied on its own", () => {
    let position = limit(FIRST_VIEW, pages[0]);
    let page = pages[0];
    for (const next of pages.slice(1)) {
      for (const key of [
        "left",
        "top",
        "minScale",
        "width",
        "height",
      ] as const) {
        page = { ...page, [key]: next[key] };
        position = limit(position, page);
      }
    }
    expect(showsContent(position)).toBe(false);
  });
});
