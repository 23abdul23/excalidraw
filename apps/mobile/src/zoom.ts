// Zooming and fitting, in dp. A position places the page's point 0, 0 in the
// view, as PenView does.

import type { Bounds } from "./bands";

type Position = { x: number; y: number; scale: number };
type View = { width: number; height: number };

/** as in PenView */
export const MAX_SCALE = 10;
const STEP = 0.1;
/** space around fitted bounds */
const FIT_PADDING = 24;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** The same point stays at the view's centre. */
export const zoomAround = (
  { x, y, scale }: Position,
  view: View,
  newScale: number,
): Position => {
  const cx = view.width / 2;
  const cy = view.height / 2;
  return {
    x: cx - ((cx - x) * newScale) / scale,
    y: cy - ((cy - y) * newScale) / scale,
    scale: newScale,
  };
};

/** the next step of 10% in or out (-1), within the limits */
export const stepScale = (
  scale: number,
  direction: 1 | -1,
  minScale: number,
) => {
  // (in whole steps, so that 37% goes to 40% or 30%)
  const steps = scale / STEP;
  const next =
    direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1;
  return clamp(Math.round(next) / 10, minScale, MAX_SCALE);
};

/** Shows the bounds in the middle of the view, as large as fits up to `maxScale`. */
export const fitBounds = (
  bounds: Bounds,
  view: View,
  minScale: number,
  maxScale: number,
): Position => {
  const width = Math.max(bounds.right - bounds.left, 1);
  const height = Math.max(bounds.bottom - bounds.top, 1);
  const scale = clamp(
    Math.min(
      (view.width - 2 * FIT_PADDING) / width,
      (view.height - 2 * FIT_PADDING) / height,
    ),
    minScale,
    maxScale,
  );
  return {
    x: view.width / 2 - ((bounds.left + bounds.right) / 2) * scale,
    y: view.height / 2 - ((bounds.top + bounds.bottom) / 2) * scale,
    scale,
  };
};

/** whether any of the bounds is at least partly in the view */
export const isAnyVisible = (
  bounds: Iterable<Bounds>,
  { x, y, scale }: Position,
  view: View,
) => {
  const left = -x / scale;
  const top = -y / scale;
  const right = left + view.width / scale;
  const bottom = top + view.height / scale;
  for (const b of bounds) {
    if (b.left < right && b.right > left && b.top < bottom && b.bottom > top) {
      return true;
    }
  }
  return false;
};
