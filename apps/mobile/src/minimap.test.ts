import { expect, it } from "vitest";

import { getMapping, MAP_HEIGHT, MAP_WIDTH } from "./minimap";

it("fits the bounds in the minimap, centred", () => {
  const bounds = { left: -500, top: 0, right: 1500, bottom: 1000 };
  const { scale, x, y } = getMapping(bounds);
  // as wide as fits (2000 across in 240 - 16)
  expect(scale).toBeCloseTo((MAP_WIDTH - 16) / 2000);
  expect(x + bounds.left * scale).toBeCloseTo(8);
  expect(x + bounds.right * scale).toBeCloseTo(MAP_WIDTH - 8);
  // centred down
  expect(y + ((bounds.top + bounds.bottom) / 2) * scale).toBeCloseTo(
    MAP_HEIGHT / 2,
  );
});
