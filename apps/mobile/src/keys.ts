// V12: the website's keyboard shortcuts, for a hardware keyboard.
import type { KeyPress } from "../modules/pen";
import type { Tool } from "./Toolbar";

export type KeyCommand =
  | { tool: Tool["kind"] }
  | {
      command:
        | "undo"
        | "redo"
        | "delete"
        | "selectAll"
        | "deselect"
        | "zoomIn"
        | "zoomOut"
        | "zoomReset"
        | "fit"
        | "zen"
        | "viewMode"
        | "grid"
        | "snapping"
        | "stats"
        | "help"
        | "search"
        | "commands"
        | "lasso"
        | "doubleArrow";
    };

/** the website's tool keys (a letter, and a number for the first ones) */
const TOOL_KEYS: Record<string, Tool["kind"]> = {
  V: "select",
  "1": "select",
  R: "rectangle",
  "2": "rectangle",
  D: "diamond",
  "3": "diamond",
  O: "ellipse",
  "4": "ellipse",
  A: "arrow",
  "5": "arrow",
  L: "line",
  "6": "line",
  P: "pen",
  "7": "pen",
  T: "text",
  "8": "text",
  E: "eraser",
  "0": "eraser",
  H: "hand",
  K: "laser",
  F: "frame",
  S: "stickynote",
};

/** what a key does, as on the website; null for none */
export const getKeyCommand = ({
  code,
  ctrl,
  shift,
  alt,
}: KeyPress): KeyCommand | null => {
  const key = code.replace(/^KEYCODE_/, "");
  if (ctrl) {
    switch (key) {
      case "Z":
        return { command: shift ? "redo" : "undo" };
      case "Y":
        return { command: "redo" };
      case "A":
        return { command: "selectAll" };
      case "EQUALS":
      case "PLUS":
      case "NUMPAD_ADD":
        return { command: "zoomIn" };
      case "MINUS":
      case "NUMPAD_SUBTRACT":
        return { command: "zoomOut" };
      case "0":
        return { command: "zoomReset" };
      case "APOSTROPHE":
        return { command: "grid" };
      case "F":
        return { command: "search" };
      case "SLASH":
      case "P":
        return { command: "commands" };
      default:
        return null;
    }
  }
  if (alt) {
    switch (key) {
      case "Z":
        return { command: "zen" };
      case "R":
        return { command: "viewMode" };
      case "S":
        return { command: "snapping" };
      case "SLASH":
        return { command: "stats" };
      default:
        return null;
    }
  }
  if (shift) {
    return key === "1"
      ? { command: "fit" }
      : key === "SLASH"
      ? { command: "help" }
      : key === "L"
      ? { command: "lasso" }
      : key === "D"
      ? { command: "doubleArrow" }
      : null;
  }
  switch (key) {
    case "DEL":
    case "FORWARD_DEL":
      return { command: "delete" };
    case "ESCAPE":
      return { command: "deselect" };
    default:
      return key in TOOL_KEYS ? { tool: TOOL_KEYS[key] } : null;
  }
};

/** the keys, for the help sheet */
export const KEYS_HELP: [string, string][] = [
  ["V or 1, R or 2, D or 3, O or 4", "Select, rectangle, diamond, ellipse"],
  ["A or 5, L or 6, P or 7, T or 8", "Arrow, line, pen, text"],
  ["E or 0, H, K, F, S", "Eraser, hand, laser, frame, sticky note"],
  ["Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y", "Undo, redo"],
  ["Delete or Backspace, Escape, Ctrl+A", "Delete, deselect, select all"],
  ["Ctrl+plus, Ctrl+minus, Ctrl+0", "Zoom in, out, to 100%"],
  ["Shift+1", "Fit all, or the selection"],
  ["Ctrl+'", "Grid"],
  ["Ctrl+F", "Search"],
  ["Ctrl+/ or Ctrl+P", "Command palette"],
  ["Alt+S, Alt+Z, Alt+R, Alt+/", "Snapping, zen mode, view mode, stats"],
  ["Shift+L, Shift+D", "Lasso, double-sided arrow"],
  ["?", "This help"],
];
