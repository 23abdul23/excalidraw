// O11: pie slices (wedges) of an ellipse, as the website makes them.
import {
  getBoundTextElement,
  getEllipseArc,
  getEllipseArcPoint,
  isEllipseArcElement,
  isPartialEllipseArc,
  normalizeEllipseArc,
  redrawTextBoundingBox,
} from "@excalidraw/element";

import { change } from "./transform";

import type { ArcHandles } from "./render/drawArcHandles";
import type {
  EllipseArc,
  ExcalidrawEllipseElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Elements = readonly NonDeletedExcalidrawElement[];
type Ellipse = NonDeleted<ExcalidrawEllipseElement>;

const FULL_TURN = Math.PI * 2;

/** the website's first slice: clearly one, with its sides far apart */
const PIE_SLICE_SWEEP = 0.35 * FULL_TURN;

/** the ellipse selected on its own, unlocked, if any */
export const getSelectedEllipse = (selected: Elements) =>
  selected.length === 1 && selected[0].type === "ellipse" && !selected[0].locked
    ? (selected[0] as Ellipse)
    : null;

/** whether the ellipse is a wedge (not whole) */
export const isSlice = (element: NonDeletedExcalidrawElement) =>
  isEllipseArcElement(element);

/** The ellipse with this arc (null: whole), its label following the arc. */
export const setArc = (
  elements: Elements,
  ellipse: Ellipse,
  arc: EllipseArc | null,
) =>
  change(elements, new Set(), (scene) => {
    const element = scene.getElement(ellipse.id) as ExcalidrawEllipseElement;
    scene.mutateElement(element, { arc });
    const label = getBoundTextElement(
      element,
      scene.getNonDeletedElementsMap(),
    );
    if (label) {
      redrawTextBoundingBox(label, element, scene);
    }
  });

/** "Pie slice": a wedge of 35% where its arc starts. */
export const toPieSlice = (elements: Elements, ellipse: Ellipse) =>
  setArc(elements, ellipse, {
    start: getEllipseArc(ellipse).start,
    sweep: PIE_SLICE_SWEEP,
  } as EllipseArc);

/** where the wedge's two sides meet its outline, and its centre */
export const getArcHandles = (ellipse: Ellipse): ArcHandles | null => {
  const { arc } = ellipse;
  if (!isPartialEllipseArc(arc)) {
    return null;
  }
  const [sx, sy] = getEllipseArcPoint(ellipse, arc.start);
  const [ex, ey] = getEllipseArcPoint(ellipse, arc.start + arc.sweep);
  return {
    start: { x: sx, y: sy },
    end: { x: ex, y: ey },
    center: {
      x: ellipse.x + ellipse.width / 2,
      y: ellipse.y + ellipse.height / 2,
    },
  };
};

/** the arc's angle (parametric, as the arc's) of a point, around the ellipse */
const getAngleAt = (ellipse: Ellipse, { x, y }: { x: number; y: number }) => {
  const rx = ellipse.width / 2;
  const ry = ellipse.height / 2;
  const cx = ellipse.x + rx;
  const cy = ellipse.y + ry;
  // (unturned)
  const cos = Math.cos(-ellipse.angle);
  const sin = Math.sin(-ellipse.angle);
  const px = (x - cx) * cos - (y - cy) * sin;
  const py = (x - cx) * sin + (y - cy) * cos;
  return Math.atan2(py / (ry || 1), px / (rx || 1));
};

/**
 * The wedge with one side dragged to a point: the start's side moves the
 * start (the end stays), the end's side the sweep.
 */
export const dragArcSide = (
  elements: Elements,
  ellipse: Ellipse,
  side: "start" | "end",
  point: { x: number; y: number },
) => {
  const { start, sweep } = getEllipseArc(ellipse);
  const angle = getAngleAt(ellipse, point);
  const turn = (value: number) =>
    ((value % FULL_TURN) + FULL_TURN) % FULL_TURN || FULL_TURN;
  const arc =
    side === "start"
      ? { start: angle, sweep: turn(start + sweep - angle) }
      : { start, sweep: turn(angle - start) };
  return setArc(elements, ellipse, normalizeEllipseArc(arc));
};
