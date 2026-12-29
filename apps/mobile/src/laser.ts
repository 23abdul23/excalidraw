// T09: the laser pointer's fading trail. It lives on the UI thread only and is
// never saved. A trail is flat [x, y, time, ...] in page units and ms, with a
// NaN triple where a new stroke starts.

/** as on the website: a point fades out over this long */
export const LASER_DECAY_TIME = 1000;
/** and over this many points from the pen */
const DECAY_LENGTH = 50;
/** the website's laser colour */
export const LASER_COLOR = "red";

// (the engine's easeOut, which isn't a worklet)
const easeOut = (k: number) => {
  "worklet";
  return 1 - Math.pow(1 - k, 4);
};

/** The trail without what has faded by `now`. */
export const pruneLaser = (trail: readonly number[], now: number) => {
  "worklet";
  let start = 0;
  while (start < trail.length && !(now - trail[start + 2] < LASER_DECAY_TIME)) {
    start += 3;
  }
  return start === 0 ? (trail as number[]) : trail.slice(start);
};

/** The trail after the pen came down (`isStart`) or moved to x, y. */
export const addLaserPoint = (
  trail: readonly number[],
  x: number,
  y: number,
  now: number,
  isStart: boolean,
) => {
  "worklet";
  const kept = pruneLaser(trail, now);
  return isStart && kept.length > 0
    ? [...kept, NaN, NaN, NaN, x, y, now]
    : [...kept, x, y, now];
};

/**
 * How wide the trail is at each point, from 0 to 1: thinner the older it is
 * and the further from the pen, as on the website.
 */
export const getLaserSizes = (trail: readonly number[], now: number) => {
  "worklet";
  const count = trail.length / 3;
  const sizes: number[] = [];
  // each stroke tapers toward its own start
  let end = count;
  for (let i = count - 1; i >= 0; i--) {
    if (Number.isNaN(trail[i * 3])) {
      end = i;
      sizes[i] = 0;
      continue;
    }
    // (clamped: `now` may be a frame behind the newest point)
    const t = Math.min(
      1,
      Math.max(0, 1 - (now - trail[i * 3 + 2]) / LASER_DECAY_TIME),
    );
    const l =
      (DECAY_LENGTH - Math.min(DECAY_LENGTH, end - 1 - i)) / DECAY_LENGTH;
    sizes[i] = Math.min(easeOut(l), easeOut(t));
  }
  return sizes;
};
