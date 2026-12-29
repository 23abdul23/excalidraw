import {
  getElementAbsoluteCoords,
  getElementBounds,
  getElementLineSegments,
  isTextElement,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";
import { getLassoSelectedElementIds } from "excalidraw-lasso";

import { getElementAt } from "./hitTest";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math/types";
import type { HitOptions } from "./hitTest";

type Point = { x: number; y: number };

/** a movement shorter than this, in dp, is a tap */
export const TAP_SLOP = 10;

/**
 * The elements selected by a tap or a box drawn from `start` to `end`: a tap
 * selects the element there, or nothing; a box the elements wholly inside it,
 * as on the website. While adding, a tap adds or removes its element and a
 * box adds to what was selected.
 */
export const select = (
  elements: readonly NonDeletedExcalidrawElement[],
  start: Point,
  end: Point,
  options: HitOptions & { selectedIds: ReadonlySet<string>; isAdding: boolean },
): Set<string> => {
  const { selectedIds, isAdding } = options;
  const isTap =
    Math.hypot(end.x - start.x, end.y - start.y) * options.zoom < TAP_SLOP;
  if (isTap) {
    const hit = getElementAt(elements, start, options);
    if (!isAdding) {
      return new Set(hit ? [hit.id] : []);
    }
    const ids = new Set(selectedIds);
    if (hit && !ids.delete(hit.id)) {
      ids.add(hit.id);
    }
    return ids;
  }
  const left = Math.min(start.x, end.x);
  const right = Math.max(start.x, end.x);
  const top = Math.min(start.y, end.y);
  const bottom = Math.max(start.y, end.y);
  const elementsMap = new Map(elements.map((element) => [element.id, element]));
  const inside = elements.filter((element) => {
    if (!isSelectable(element)) {
      return false;
    }
    const [x1, y1, x2, y2] = getElementBounds(
      element,
      elementsMap as unknown as ElementsMap,
    );
    return x1 >= left && x2 <= right && y1 >= top && y2 <= bottom;
  });
  return new Set([
    ...(isAdding ? selectedIds : []),
    ...inside.map(({ id }) => id),
  ]);
};

/**
 * The elements inside a loop (x, y, x, y...), by the website's rules: wholly
 * inside and not crossed by it, groups only whole. While adding, they are
 * added to what was selected. A loop shorter than a tap is a tap.
 */
export const lassoSelect = (
  elements: readonly NonDeletedExcalidrawElement[],
  loop: readonly number[],
  options: HitOptions & { selectedIds: ReadonlySet<string>; isAdding: boolean },
): Set<string> => {
  const xs = loop.filter((_, i) => i % 2 === 0);
  const ys = loop.filter((_, i) => i % 2 === 1);
  const start = { x: xs[0], y: ys[0] };
  const size = Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  if (size * options.zoom < TAP_SLOP) {
    return select(elements, start, start, options);
  }
  const elementsMap = new Map(
    elements.map((element) => [element.id, element]),
  ) as unknown as ElementsMap;
  const { selectedElementIds } = getLassoSelectedElementIds({
    lassoPath: xs.map((x, i) => pointFrom<GlobalPoint>(x, ys[i])),
    elements,
    elementsMap,
    // only for the elements near the loop, which is all it asks for
    elementsSegments: {
      get: (id: string) => {
        const element = elementsMap.get(id);
        return element && getElementLineSegments(element, elementsMap);
      },
    } as Map<string, ReturnType<typeof getElementLineSegments>>,
    intersectedElements: new Set(),
    enclosedElements: new Set(),
    simplifyDistance: 5 / options.zoom,
  });
  return new Set([
    ...(options.isAdding ? options.selectedIds : []),
    ...selectedElementIds,
  ]);
};

/** the box around an element, unturned, and its angle: [left, top, right, bottom, angle] */
export type SelectionBox = [number, number, number, number, number];

export const getSelectionBox = (
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
): SelectionBox => {
  const [x1, y1, x2, y2] = getElementAbsoluteCoords(element, elementsMap);
  return [x1, y1, x2, y2, element.angle];
};

/** Whether a point is in one of the boxes, or near it (in page units). */
export const isInBoxes = (
  boxes: readonly SelectionBox[],
  x: number,
  y: number,
  margin: number,
) => {
  "worklet";
  return boxes.some(([left, top, right, bottom, angle]) => {
    const cx = (left + right) / 2;
    const cy = (top + bottom) / 2;
    // turned back around the centre
    const cos = Math.cos(-angle);
    const sin = Math.sin(-angle);
    const px = cx + (x - cx) * cos - (y - cy) * sin;
    const py = cy + (x - cx) * sin + (y - cy) * cos;
    return (
      px >= left - margin &&
      px <= right + margin &&
      py >= top - margin &&
      py <= bottom + margin
    );
  });
};

/** what can be selected: not locked, and not a label (it goes with its shape) */
export const isSelectable = (element: NonDeletedExcalidrawElement) =>
  !element.locked && !(isTextElement(element) && element.containerId);

/** The selected elements and their labels, which go with them. */
export const withLabels = (
  selected: readonly NonDeletedExcalidrawElement[],
  getElement: (id: string) => NonDeletedExcalidrawElement | null,
) => {
  const ids = new Set(selected.map(({ id }) => id));
  const labels = selected.flatMap((element) =>
    (element.boundElements ?? []).flatMap(({ id, type }) => {
      const label = type === "text" && !ids.has(id) ? getElement(id) : null;
      return label ? [label] : [];
    }),
  );
  return [...selected, ...labels];
};

export type HandleType =
  | "n"
  | "s"
  | "w"
  | "e"
  | "nw"
  | "ne"
  | "sw"
  | "se"
  | "rotation";

/** where each handle is on the unturned frame, from 0 to 1 */
const HANDLE_SPOTS: [HandleType, number, number][] = [
  ["nw", 0, 0],
  ["ne", 1, 0],
  ["sw", 0, 1],
  ["se", 1, 1],
  ["n", 0.5, 0],
  ["s", 0.5, 1],
  ["w", 0, 0.5],
  ["e", 1, 0.5],
];

/** the handles' size and the rotation handle's distance, in dp, for touch */
export const HANDLE_SIZE = 20;
const ROTATION_DISTANCE = 36;

/** The frame with the handles: one element's box, or around them all. */
export const getFrame = (
  boxes: readonly SelectionBox[],
): SelectionBox | null => {
  "worklet";
  if (boxes.length < 2) {
    return boxes[0] ?? null;
  }
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x1, y1, x2, y2, angle] of boxes) {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    for (const [x, y] of [
      [x1, y1],
      [x2, y1],
      [x1, y2],
      [x2, y2],
    ]) {
      const px = cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle);
      const py = cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle);
      left = Math.min(left, px);
      right = Math.max(right, px);
      top = Math.min(top, py);
      bottom = Math.max(bottom, py);
    }
  }
  return [left, top, right, bottom, 0];
};

/**
 * Where the handles of a frame are, on the page: corners, sides (not for
 * several elements, as on the website) and the rotation handle above.
 */
export const getHandles = (
  frame: SelectionBox,
  scale: number,
  isMultiple: boolean,
) => {
  "worklet";
  const [left, top, right, bottom, angle] = frame;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  // a little outside of the selection's dashed box
  const space = 6 / scale;
  const spots = HANDLE_SPOTS.filter(
    ([type]) => !isMultiple || type.length === 2,
  )
    .map(([type, fx, fy]): [HandleType, number, number] => [
      type,
      left - space + fx * (right - left + 2 * space),
      top - space + fy * (bottom - top + 2 * space),
    ])
    .concat([["rotation", cx, top - space - ROTATION_DISTANCE / scale]]);
  return spots.map(([type, x, y]) => ({
    type,
    x: cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle),
    y: cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle),
  }));
};

/** The handle at a point, if one is near enough to touch. */
export const getHandleAt = (
  handles: ReturnType<typeof getHandles>,
  x: number,
  y: number,
  scale: number,
): HandleType | null => {
  "worklet";
  let best: HandleType | null = null;
  let bestDistance = HANDLE_SIZE / scale;
  for (const handle of handles) {
    const distance = Math.hypot(handle.x - x, handle.y - y);
    if (distance < bestDistance) {
      best = handle.type;
      bestDistance = distance;
    }
  }
  return best;
};

/** between the bar and the selection, with its handles, in dp */
const GAP = 56;
const MARGIN = 8;

/**
 * Where the bar goes, in dp of the page view: above the selection, or below
 * it, or else at the top; never over it if there's room.
 */
export const placeBar = (
  boxes: readonly SelectionBox[],
  { x, y, scale }: { x: number; y: number; scale: number },
  bar: { width: number; height: number },
  view: { width: number; height: number },
) => {
  "worklet";
  const frame = getFrame(boxes);
  if (!frame) {
    return { left: 0, top: 0 };
  }
  // the box on the screen that holds the turned frame
  const [x1, y1, x2, y2, angle] = frame;
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const halfWidth =
    (Math.abs((x2 - x1) * Math.cos(angle)) +
      Math.abs((y2 - y1) * Math.sin(angle))) /
    2;
  const halfHeight =
    (Math.abs((x2 - x1) * Math.sin(angle)) +
      Math.abs((y2 - y1) * Math.cos(angle))) /
    2;
  const top = y + (cy - halfHeight) * scale;
  const bottom = y + (cy + halfHeight) * scale;
  const center = x + cx * scale;
  const left = Math.min(
    Math.max(center - bar.width / 2, MARGIN),
    view.width - bar.width - MARGIN,
  );
  if (top - GAP - bar.height >= MARGIN) {
    return { left, top: top - GAP - bar.height };
  }
  if (bottom + GAP + bar.height <= view.height - MARGIN) {
    return { left, top: bottom + GAP };
  }
  return { left, top: MARGIN };
};
