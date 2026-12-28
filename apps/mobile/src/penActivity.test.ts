import { expect, it } from "vitest";

import { setPenDown, watchForPen } from "./penActivity";

it("tells touches from a palm that rests while the pen writes", () => {
  const before = watchForPen();
  expect(before()).toBe(false);

  setPenDown(true);
  const during = watchForPen();
  expect(before()).toBe(true);
  expect(during()).toBe(true);

  // the palm lifts after the pen
  setPenDown(false);
  expect(before()).toBe(true);
  expect(during()).toBe(true);
  expect(watchForPen()()).toBe(false);
});
