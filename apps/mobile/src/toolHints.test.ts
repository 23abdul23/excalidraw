import { expect, it } from "vitest";

import { getToolHint } from "./toolHints";

const none = { hasSelection: false, isLineOpen: false };

it("has a hint for every tool, and for an open line", () => {
  for (const kind of [
    "pen",
    "eraser",
    "select",
    "hand",
    "line",
    "arrow",
    "text",
    "autoshape",
    "fill",
    "laser",
    "rectangle",
    "frame",
    "stickynote",
  ] as const) {
    expect(getToolHint(kind, none)).toBeTruthy();
  }
  expect(getToolHint("line", { ...none, isLineOpen: true })).toMatch(/Done/);
  expect(getToolHint("select", { ...none, hasSelection: true })).toMatch(
    /move/,
  );
});
