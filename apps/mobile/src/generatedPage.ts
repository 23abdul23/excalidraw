const STROKE_COUNT = 2000;
const POINTS_PER_STROKE = 120;

const COLUMNS = 40;
const COLUMN_WIDTH = 24;
const LINE_HEIGHT = 48;

/**
 * Points of strokes that resemble lines of handwriting, from the top of the
 * page down. Always the same ones, so that tests can be compared.
 */
export const generateStrokes = () =>
  Array.from({ length: STROKE_COUNT }, (_, index) => {
    const left = 20 + (index % COLUMNS) * COLUMN_WIDTH;
    const middle = 40 + Math.floor(index / COLUMNS) * LINE_HEIGHT;
    const stroke: number[] = [];
    for (let i = 0; i < POINTS_PER_STROKE; i++) {
      const t = i / (POINTS_PER_STROKE - 1);
      const turn = t * Math.PI * 2;
      stroke.push(
        left + t * 14 + 4 * Math.sin(turn * (1 + (index % 3))),
        middle + 11 * Math.sin(turn * (1 + (index % 2)) + index),
        0.3 + 0.4 * Math.sin(t * Math.PI),
      );
    }
    return stroke;
  });
