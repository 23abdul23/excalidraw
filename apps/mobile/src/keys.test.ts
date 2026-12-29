import { expect, it } from "vitest";

import { getKeyCommand } from "./keys";

const press = (
  code: string,
  modifiers: Partial<Record<"ctrl" | "shift" | "alt", boolean>> = {},
) =>
  getKeyCommand({
    code: `KEYCODE_${code}`,
    ctrl: false,
    shift: false,
    alt: false,
    ...modifiers,
  });

it("chooses tools by the website's letters and numbers", () => {
  expect(press("R")).toEqual({ tool: "rectangle" });
  expect(press("2")).toEqual({ tool: "rectangle" });
  expect(press("V")).toEqual({ tool: "select" });
  expect(press("Q")).toBeNull();
});

it("knows the website's commands", () => {
  expect(press("Z", { ctrl: true })).toEqual({ command: "undo" });
  expect(press("Z", { ctrl: true, shift: true })).toEqual({ command: "redo" });
  expect(press("Y", { ctrl: true })).toEqual({ command: "redo" });
  expect(press("DEL")).toEqual({ command: "delete" });
  expect(press("1", { shift: true })).toEqual({ command: "fit" });
  expect(press("SLASH", { shift: true })).toEqual({ command: "help" });
  expect(press("L", { shift: true })).toEqual({ command: "lasso" });
  expect(press("D", { shift: true })).toEqual({ command: "doubleArrow" });
  expect(press("Z", { alt: true })).toEqual({ command: "zen" });
  expect(press("F", { ctrl: true })).toEqual({ command: "search" });
  expect(press("P", { ctrl: true })).toEqual({ command: "commands" });
  // (a letter with Ctrl is no tool)
  expect(press("R", { ctrl: true })).toBeNull();
});
