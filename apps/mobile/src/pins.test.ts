import { describe, expect, it } from "vitest";

import { vi } from "vitest";

import { createPins, MAX_PINS, movePin, togglePin, toPins } from "./pins";

describe("pins", () => {
  it("pins a colour at the end, and unpins a pinned one", () => {
    expect(togglePin(["#e03131"], "#1971c2")).toEqual(["#e03131", "#1971c2"]);
    expect(togglePin(["#e03131", "#1971c2"], "#e03131")).toEqual(["#1971c2"]);
  });

  it("keeps the newest pins when there are too many", () => {
    const pins = Array.from({ length: MAX_PINS }, (_, i) => `#00000${i}`);
    const pinned = togglePin(pins, "#ffffff");
    expect(pinned).toHaveLength(MAX_PINS);
    expect(pinned.at(-1)).toBe("#ffffff");
    expect(pinned).not.toContain("#000000");
  });

  it("moves a pin, clamped to the row", () => {
    expect(movePin(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(movePin(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(movePin(["a", "b", "c"], 1, 9)).toEqual(["a", "c", "b"]);
    expect(movePin(["a", "b", "c"], 1, -3)).toEqual(["b", "a", "c"]);
  });

  it("reads only strings from a stored setting", () => {
    expect(toPins(["#e03131", 3, null, "red"])).toEqual(["#e03131", "red"]);
    expect(toPins({ 0: "#e03131" })).toEqual([]);
    expect(toPins(undefined)).toEqual([]);
  });

  it("saves the pins as they change, not the ones it starts with", () => {
    const save = vi.fn();
    const pins = createPins();
    const disconnect = pins.connect(["#e03131"], save);
    expect(save).not.toHaveBeenCalled();
    pins.set(["#e03131", "#1971c2"]);
    expect(save).toHaveBeenCalledWith(["#e03131", "#1971c2"]);
    disconnect();
    pins.set([]);
    expect(save).toHaveBeenCalledTimes(1);
  });
});
