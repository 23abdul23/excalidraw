import { describe, expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

const { Skia } = await import("react-native-skia");
const { drawLaser } = await import("./drawLaser");

/** whether the pixel at x, y is still white (the laser is red) */
const drawTrail = async (
  trail: number[],
  now: number,
  x: number,
  y: number,
) => {
  const surface = Skia.Surface.MakeRaster(100, 100)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("white"));
  drawLaser(canvas, trail, now, 1);
  surface.flush();
  const pixel = (await surface.makeImageSnapshot().readPixels(x, y, {
    width: 1,
    height: 1,
    alphaType: 1,
    colorType: 4,
  })) as Uint8Array;
  return pixel[1] > 250;
};

// a stroke from 10,50 to 90,50, then one from 10,10 to 10,30
const trail = [
  10,
  50,
  0,
  50,
  50,
  0,
  90,
  50,
  0,
  NaN,
  NaN,
  NaN,
  10,
  10,
  0,
  10,
  30,
  0,
];

describe("drawLaser", () => {
  it("draws each stroke near the pen, and nothing between strokes", async () => {
    expect(await drawTrail(trail, 0, 80, 50)).toBe(false);
    expect(await drawTrail(trail, 0, 10, 25)).toBe(false);
    // (where the strokes would be joined)
    expect(await drawTrail(trail, 0, 50, 30)).toBe(true);
  });

  it("draws nothing once the trail has faded", async () => {
    expect(await drawTrail(trail, 5000, 80, 50)).toBe(true);
  });
});
