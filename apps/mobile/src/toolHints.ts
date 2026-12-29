import type { Tool } from "./Toolbar";

/** V08: what the current tool does, as the website's hints, for the pen. */
export const getToolHint = (
  kind: Tool["kind"],
  { hasSelection, isLineOpen }: { hasSelection: boolean; isLineOpen: boolean },
): string | null => {
  if (isLineOpen) {
    return "Tap to add a point, tap the last point or Done to finish";
  }
  switch (kind) {
    case "pen":
      return "Write with the pen; two fingers scroll and zoom";
    case "eraser":
      return "Rub out with the pen";
    case "select":
      return hasSelection
        ? "Drag to move, use the handles to resize or turn; long press for more"
        : "Tap to select, draw a loop around things to select them";
    case "hand":
      return "The pen scrolls the page";
    case "line":
    case "arrow":
      return "Drag for a straight one, tap to start one of several points";
    case "text":
      return "Tap where the text goes";
    case "autoshape":
      return "Sketch a shape: it becomes a clean one";
    case "fill":
      return "Tap inside a closed area to fill it";
    case "laser":
      return "Point with the pen: the trail fades";
    case "frame":
      return "Drag to draw a frame around things";
    case "stickynote":
      return "Tap to place a sticky note, or drag to size it";
    default:
      return "Drag to draw the shape, or tap for one of the default size";
  }
};

/** every tool's name, as the toolbar shows it (for the command palette) */
export const TOOL_NAMES: [Tool["kind"], string][] = [
  ["pen", "Pen"],
  ["eraser", "Eraser"],
  ["select", "Select"],
  ["hand", "Hand"],
  ["rectangle", "Rectangle"],
  ["diamond", "Diamond"],
  ["ellipse", "Ellipse"],
  ["stickynote", "Sticky note"],
  ["frame", "Frame"],
  ["line", "Line"],
  ["arrow", "Arrow"],
  ["text", "Text"],
  ["autoshape", "Draw to shape"],
  ["fill", "Fill"],
  ["laser", "Laser"],
];
