// The page is cached in bands: strips as wide as the content, of equal height.
// Everything here is in page coordinates and knows nothing of Skia.

export type Bounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/** the bands from `top` to `bottom`, both included */
export const getBandsBetween = (
  top: number,
  bottom: number,
  bandHeight: number,
) => {
  "worklet";
  const first = Math.floor(top / bandHeight);
  const last = Math.floor(bottom / bandHeight);
  const bands: number[] = [];
  for (let band = first; band <= last; band++) {
    bands.push(band);
  }
  return bands;
};

/**
 * The bands to keep in memory, at most `limit`: first the visible ones, then
 * the ones around them, nearest first. Only bands from `first` to `last`.
 */
export const getBandsToCache = (
  top: number,
  bottom: number,
  bandHeight: number,
  first: number,
  last: number,
  limit: number,
) => {
  const visible = getBandsBetween(top, bottom, bandHeight);
  const bands = [...visible];
  for (let distance = 1; distance <= limit; distance++) {
    bands.push(visible[visible.length - 1] + distance, visible[0] - distance);
  }
  return bands.filter((band) => band >= first && band <= last).slice(0, limit);
};

/** where the page stood before it grew; it is always part of the page */
export const HOME: Bounds = { left: 0, top: 0, right: 1000, bottom: 0 };

/** the content grows sideways in steps of this, as a change redraws every band */
const WIDTH_STEP = 500;

/**
 * The infinite canvas. `content` is what the bands cover: the elements and
 * HOME, in whole steps. The page, where one can scroll, is that and one screen
 * (at 100%) around it. `minScale` fits the content into the view, unless more
 * than `maxBands` bands would then be visible.
 */
export const getPageLayout = (
  elements: Bounds,
  view: { width: number; height: number },
  bandHeight: number,
  maxBands: number,
) => {
  const content = {
    left:
      Math.floor(Math.min(elements.left, HOME.left) / WIDTH_STEP) * WIDTH_STEP,
    top: Math.floor(Math.min(elements.top, HOME.top) / bandHeight) * bandHeight,
    right:
      Math.ceil(Math.max(elements.right, HOME.right) / WIDTH_STEP) * WIDTH_STEP,
    bottom:
      Math.ceil(Math.max(elements.bottom, HOME.bottom) / bandHeight) *
      bandHeight,
  };
  const page = {
    left: content.left - view.width,
    top: content.top - view.height,
    right: content.right + view.width,
    bottom: content.bottom + bandHeight + view.height,
  };
  const fit = Math.min(
    view.width / (content.right - content.left),
    view.height / Math.max(content.bottom - content.top, bandHeight),
  );
  // a band more, as the visible part rarely starts at a band's edge
  const fewestBands = view.height / ((maxBands - 1) * bandHeight);
  // (and never below the website's 10%)
  const minScale = Math.min(1, Math.max(fit, fewestBands, 0.1));
  return { content, page, minScale };
};

/** the smallest bounds around both */
export const getUnion = (a: Bounds, b: Bounds): Bounds => ({
  left: Math.min(a.left, b.left),
  top: Math.min(a.top, b.top),
  right: Math.max(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
});
