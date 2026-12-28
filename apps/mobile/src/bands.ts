// The page is cached in bands: strips as wide as the page, of equal height.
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
  const first = Math.max(Math.floor(top / bandHeight), 0);
  const last = Math.floor(bottom / bandHeight);
  const bands: number[] = [];
  for (let band = first; band <= last; band++) {
    bands.push(band);
  }
  return bands;
};

/**
 * The bands to keep in memory, at most `limit`: first the visible ones, then
 * the ones around them, nearest first.
 */
export const getBandsToCache = (
  top: number,
  bottom: number,
  bandHeight: number,
  bandCount: number,
  limit: number,
) => {
  const visible = getBandsBetween(top, bottom, bandHeight);
  const bands = visible.filter((band) => band < bandCount);
  for (let distance = 1; distance <= limit; distance++) {
    bands.push(visible[visible.length - 1] + distance, visible[0] - distance);
  }
  return bands.filter((band) => band >= 0 && band < bandCount).slice(0, limit);
};
