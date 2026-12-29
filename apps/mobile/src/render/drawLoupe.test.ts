import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ PixelRatio: { get: () => 2 } }));
vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

const { Skia } = await import("react-native-skia");
const { drawLoupe, LOUPE_RADIUS } = await import("./drawLoupe");
const { LIGHT_PAGE } = await import("../pageCache");

/** a red square of the page, from 0,0 to 10,10 */
const makeLayer = () => {
  const surface = Skia.Surface.MakeRaster(10, 10)!;
  surface.getCanvas().drawColor(Skia.Color("red"));
  surface.flush();
  return {
    image: surface.makeImageSnapshot(),
    bounds: { left: 0, top: 0, right: 10, bottom: 10 },
  };
};

/** the red and green of each pixel asked for, after the loupe at 5,5 */
const drawAt = async (
  at: { x: number; y: number } | null,
  pixels: [number, number][],
) => {
  const surface = Skia.Surface.MakeRaster(120, 200)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("black"));
  // the page's 0,0 at 50,150 of the screen
  drawLoupe(
    canvas,
    at,
    [makeLayer()],
    { x: 50, y: 150, scale: 1, isMoving: false },
    {
      height: 200,
      page: { left: 0, top: 0, right: 100, bottom: 100 },
      colors: LIGHT_PAGE,
    },
  );
  surface.flush();
  const image = surface.makeImageSnapshot();
  return Promise.all(
    pixels.map(async ([x, y]) => {
      const pixel = (await image.readPixels(x, y, {
        width: 1,
        height: 1,
        alphaType: 1,
        colorType: 4,
      })) as Uint8Array;
      return [pixel[0], pixel[1]];
    }),
  );
};

describe("drawLoupe", () => {
  it("draws nothing without a point", async () => {
    expect(await drawAt(null, [[55, 75]])).toEqual([[0, 0]]);
  });

  it("shows the page around the point, bigger, above it", async () => {
    // the point is at 55,155 of the screen: the loupe's centre is
    // 24 + 56 above it, and shows the page 3 times bigger
    const centre: [number, number] = [55, 155 - 24 - LOUPE_RADIUS];
    const [red, paper, outside] = await drawAt({ x: 5, y: 5 }, [
      // the red square, 30 wide in the loupe (the cross is at the centre)
      [centre[0] + 12, centre[1] + 12],
      // the paper beside it
      [centre[0] + 30, centre[1] + 30],
      // and beyond the loupe, nothing
      [centre[0], centre[1] + LOUPE_RADIUS + 10],
    ]);
    expect(red).toEqual([255, 0]);
    expect(paper).toEqual([255, 255]);
    expect(outside).toEqual([0, 0]);
  });
});
