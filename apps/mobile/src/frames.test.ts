import { describe, expect, it } from "vitest";

import { FRAME_STYLE, THEME } from "@excalidraw/common";
import {
  newElement,
  newTextElement,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import {
  frameToElement,
  getAddedToFrame,
  getChildIds,
  getFrameTitle,
  isOnFrameTitle,
} from "./frames";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const frame = frameToElement({ x: 0, y: 0, width: 200, height: 200 });
const box = (x: number, y: number, extra = {}) =>
  ({
    ...newElement({ type: "rectangle", x, y, width: 50, height: 50 }),
    ...extra,
  } as NonDeletedExcalidrawElement);

describe("frameToElement", () => {
  it("makes a frame in the website's frame style, named by default", () => {
    expect(frame).toMatchObject({
      type: "frame",
      name: null,
      strokeColor: FRAME_STYLE.strokeColor,
      roughness: 0,
      width: 200,
    });
  });
});

describe("getAddedToFrame", () => {
  it("takes in what is completely inside, with its label", () => {
    const inside = box(10, 10, { boundElements: [{ id: "l", type: "text" }] });
    const label = {
      ...newTextElement({ text: "a", x: 20, y: 20 }),
      id: "l",
      containerId: inside.id,
    } as NonDeletedExcalidrawElement;
    const across = box(180, 10);
    const outside = box(400, 10);
    const added = getAddedToFrame(frame, [inside, label, across, outside]);
    expect(added.map(({ id }) => id).sort()).toEqual([inside.id, "l"].sort());
    expect(added.every(({ frameId }) => frameId === frame.id)).toBe(true);
    expect(added[0].version).toBeGreaterThan(inside.version);
  });

  it("leaves out other frames and what is in them", () => {
    const inner = frameToElement({ x: 10, y: 10, width: 100, height: 100 });
    const child = box(20, 20, { frameId: inner.id });
    expect(getAddedToFrame(frame, [inner, child])).toEqual([]);
  });

  it("leaves out what is already in it", () => {
    expect(
      getAddedToFrame(frame, [box(10, 10, { frameId: frame.id })]),
    ).toEqual([]);
  });
});

describe("the frame's name", () => {
  it("sits just above the frame's top left", () => {
    const title = getFrameTitle(frame, THEME.LIGHT);
    expect(title.text).toBe("Frame");
    expect(title.x).toBe(0);
    expect(title.y + title.height).toBe(-FRAME_STYLE.nameOffsetY);
    expect(title.strokeColor).toBe(FRAME_STYLE.nameColorLightTheme);
  });

  it("is cut short to the frame's width", () => {
    const named = { ...frame, name: "A very long frame name", width: 100 };
    expect(getFrameTitle(named, THEME.LIGHT).text).toBe("A very ...");
  });

  it("is where a tap renames, also when it is short", () => {
    expect(isOnFrameTitle(frame, 10, -10, 4)).toBe(true);
    expect(isOnFrameTitle(frame, 10, 50, 4)).toBe(false);
    expect(isOnFrameTitle(frame, 150, -10, 4)).toBe(false);
  });
});

describe("getChildIds", () => {
  it("lists what is in the frames", () => {
    const child = box(10, 10, { frameId: frame.id });
    expect(getChildIds(new Set([frame.id]), [frame, child, box(0, 0)])).toEqual(
      [child.id],
    );
  });
});
