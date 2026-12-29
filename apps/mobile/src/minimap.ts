import type { Bounds } from "./bands";

export const MAP_WIDTH = 240;
export const MAP_HEIGHT = 160;
const PADDING = 8;

/** where the page's bounds go in the minimap: its scale and offset */
export const getMapping = (bounds: Bounds) => {
  const scale = Math.min(
    (MAP_WIDTH - 2 * PADDING) / Math.max(bounds.right - bounds.left, 1),
    (MAP_HEIGHT - 2 * PADDING) / Math.max(bounds.bottom - bounds.top, 1),
  );
  return {
    scale,
    x:
      (MAP_WIDTH - (bounds.right - bounds.left) * scale) / 2 -
      bounds.left * scale,
    y:
      (MAP_HEIGHT - (bounds.bottom - bounds.top) * scale) / 2 -
      bounds.top * scale,
  };
};
