import { describe, expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

const { Skia } = await import("react-native-skia");
const { drawSelection } = await import("./drawSelection");

/** the colours of a row of pixels of a 200 x 200 picture, drawn at 2x */
const drawRow = async (
  y: number,
  ...args: Parameters<typeof drawSelection> extends [unknown, ...infer Rest]
    ? Rest
    : never
) => {
  const surface = Skia.Surface.MakeRaster(200, 200)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("white"));
  canvas.scale(2, 2);
  drawSelection(canvas, ...args);
  surface.flush();
  const pixels = (await surface.makeImageSnapshot().readPixels(0, y, {
    width: 200,
    height: 1,
    alphaType: 1,
    colorType: 4,
  })) as Uint8Array;
  return Array.from({ length: 200 }, (_, x) => [
    ...pixels.slice(4 * x, 4 * x + 3),
  ]);
};

const isWhite = ([r, g, b]: number[]) => r > 250 && g > 250 && b > 250;

describe("drawSelection", () => {
  it("draws nothing without a selection", async () => {
    expect((await drawRow(100, [], null, 2)).every(isWhite)).toBe(true);
  });

  it("tints the box being drawn", async () => {
    const row = await drawRow(100, [], { x0: 80, y0: 80, x1: 20, y1: 20 }, 2);
    expect(isWhite(row[100])).toBe(false);
    expect(isWhite(row[180])).toBe(true);
  });

  it("draws a dashed box around a selected element, with some space", async () => {
    // the element is 25..75; 6 dp of space is 3 page units, so 6 pixels at 2x
    const row = await drawRow(100, [[25, 25, 75, 75, 0]], null, 2);
    const drawn = row.flatMap((color, x) => (isWhite(color) ? [] : [x]));
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(40);
    expect(Math.min(...drawn)).toBeLessThan(46);
    expect(Math.max(...drawn)).toBeGreaterThan(154);
    expect(isWhite(row[100])).toBe(true);
  });
});
