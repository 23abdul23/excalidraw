import type { AppClassProperties } from "@excalidraw/excalidraw/types";

import { insertComponent } from "../data/systemDesign/insertComponent";

import type { SystemDesignComponentId } from "../data/systemDesign/components";

type ClientPoint = { clientX: number; clientY: number };

const REPEAT_OFFSET = 32; // px
const REPEATS_PER_DIAGONAL = 8;
const DIAGONALS = 4;

/** the center of the canvas area the editor's UI leaves uncovered */
export const getVisibleCenter = (app: AppClassProperties): ClientPoint => {
  const { width, height, offsetLeft, offsetTop } = app.state;
  const {
    top = 0,
    right = 0,
    bottom = 0,
    left = 0,
  } = app.viewport.getOffsets({
    padding: 0,
    // placing selects the component, which opens the styles panel: count it
    // in from the start, so that the center doesn't move between placements
    reserve: { stylesPanel: true },
  });
  return {
    clientX: offsetLeft + (left + width - right) / 2,
    clientY: offsetTop + (top + height - bottom) / 2,
  };
};

/** shifts the nth placement in a row, so that none hides the previous ones */
export const offsetRepeat = (
  { clientX, clientY }: ClientPoint,
  repeat: number,
): ClientPoint => {
  const step = repeat % REPEATS_PER_DIAGONAL;
  const diagonal = Math.floor(repeat / REPEATS_PER_DIAGONAL) % DIAGONALS;
  return {
    clientX: clientX + (step + diagonal * 2) * REPEAT_OFFSET,
    clientY: clientY + step * REPEAT_OFFSET,
  };
};

/**
 * Inserts the component centered on the point. The pen goes back to drawing if
 * it was drawing; otherwise the component is left selected.
 */
export const placeComponent = (
  app: AppClassProperties,
  id: SystemDesignComponentId,
  label: string,
  point: ClientPoint,
): boolean => {
  // read first: inserting switches to the selection tool
  const wasDrawing = app.state.activeTool.type === "freedraw";
  if (!insertComponent(app, id, label, point)) {
    return false;
  }
  if (wasDrawing) {
    app.setActiveTool({ type: "freedraw" });
  }
  return true;
};

/** how many were placed in a row at the center of the same viewport */
const repeats = new WeakMap<
  AppClassProperties,
  { viewport: string; count: number; center: ClientPoint }
>();

/** Places the component at the visible center, next to earlier repeats. */
export const placeComponentAtCenter = (
  app: AppClassProperties,
  id: SystemDesignComponentId,
  label: string,
): boolean => {
  // a moved viewport shows another part of the canvas: start over there
  const { scrollX, scrollY, zoom } = app.state;
  const viewport = `${scrollX},${scrollY},${zoom.value}`;
  let previous = repeats.get(app);
  if (previous?.viewport !== viewport) {
    // kept for the repeats: placing may open UI that would move the center
    previous = { viewport, count: 0, center: getVisibleCenter(app) };
  }

  const { center, count } = previous;
  if (!placeComponent(app, id, label, offsetRepeat(center, count))) {
    return false;
  }
  repeats.set(app, { viewport, center, count: count + 1 });
  return true;
};
