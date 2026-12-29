import { describe, expect, it } from "vitest";

import { getNearestEdge, toEdge, turnEdge } from "./bars";

describe("bars", () => {
  it("snap to the nearest edge", () => {
    expect(getNearestEdge(500, 20, 1000, 800)).toBe("top");
    expect(getNearestEdge(500, 790, 1000, 800)).toBe("bottom");
    expect(getNearestEdge(30, 400, 1000, 800)).toBe("left");
    expect(getNearestEdge(980, 400, 1000, 800)).toBe("right");
  });

  it("turn to the nearest edge across", () => {
    expect(turnEdge("top", 900, 20, 1000, 800)).toBe("right");
    expect(turnEdge("left", 20, 700, 1000, 800)).toBe("bottom");
  });

  it("start where they start if the stored edge is wrong", () => {
    expect(toEdge("left", "top")).toBe("left");
    expect(toEdge("middle", "top")).toBe("top");
    expect(toEdge(undefined, "right")).toBe("right");
  });
});
