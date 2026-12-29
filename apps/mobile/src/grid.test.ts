import { expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { Skia } = await import("react-native-skia");
const { drawGrid, GRID_COLORS } = await import("./grid");

it("draws the website's grid: bold every 100, thin every 20", async () => {
  const surface = Skia.Surface.MakeRaster(201, 1)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("white"));
  // (a row between two horizontal lines)
  canvas.translate(0, -10);
  drawGrid(
    canvas,
    { left: 0, top: 10, right: 201, bottom: 11 },
    1,
    GRID_COLORS,
  );
  surface.flush();
  const pixels = (await surface.makeImageSnapshot().readPixels(0, 0, {
    width: 201,
    height: 1,
    alphaType: 1,
    colorType: 4,
  })) as Uint8Array;
  const red = (x: number) => pixels[4 * x];
  expect(red(100)).toBe(0xdd);
  expect(red(200)).toBe(0xdd);
  expect(red(50)).toBe(0xff);
  // (dashed: the thin line crosses this row in a dash)
  expect([red(19), red(20), red(21)]).toContain(0xe5);
});
