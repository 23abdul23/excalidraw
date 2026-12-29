import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { getLockedAt, setLocked } from "./locks";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const make = () =>
  convertToExcalidrawElements(
    [
      {
        type: "rectangle",
        id: "a",
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        label: { text: "A" },
      },
      { type: "rectangle", id: "b", x: 200, y: 0, width: 50, height: 50 },
    ],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];

describe("locks", () => {
  it("locks with the label, and finds what a long press unlocks", () => {
    const elements = make();
    const locked = setLocked(elements, new Set(["a"]), true);
    expect(locked.map(({ type }) => type).sort()).toEqual([
      "rectangle",
      "text",
    ]);
    expect(locked.every((element) => element.locked)).toBe(true);
    const after = elements.map(
      (element) => locked.find(({ id }) => id === element.id) ?? element,
    );
    const options = { zoom: 1, isFinger: true };
    expect(getLockedAt(after, { x: 0, y: 50 }, options)).toEqual(
      new Set(["a"]),
    );
    expect(getLockedAt(after, { x: 200, y: 0 }, options)).toEqual(new Set());
    // a locked group comes whole
    const grouped = after.map((element) => ({
      ...element,
      locked: true,
      groupIds: ["g"],
    }));
    expect(getLockedAt(grouped, { x: 0, y: 50 }, options).size).toBe(3);
    // already unlocked: nothing changes
    expect(setLocked(elements, new Set(["b"]), false)).toEqual([]);
  });
});
