import { describe, expect, it, vi } from "vitest";

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

const { Skia } = await import("react-native-skia");
const { drawLineDraft } = await import("./drawDraft");

/** whether the pixel at x, y of a 100 x 100 picture is still white */
const drawLine = async (
  draft: Parameters<typeof drawLineDraft>[1],
  x: number,
  y: number,
) => {
  const surface = Skia.Surface.MakeRaster(100, 100)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("white"));
  drawLineDraft(canvas, draft, 1);
  surface.flush();
  const pixel = (await surface.makeImageSnapshot().readPixels(x, y, {
    width: 1,
    height: 1,
    alphaType: 1,
    colorType: 4,
  })) as Uint8Array;
  return pixel[0] > 250 && pixel[1] > 250 && pixel[2] > 250;
};

const draft = {
  points: [10, 10, 90, 10],
  pen: [90, 90] as [number, number],
  color: "#000000",
  isMulti: true,
  isDone: false,
};

describe("drawLineDraft", () => {
  it("draws the placed points and the segment to the pen", async () => {
    expect(await drawLine(draft, 50, 10)).toBe(false);
    expect(await drawLine(draft, 90, 50)).toBe(false);
    expect(await drawLine(draft, 50, 50)).toBe(true);
  });

  it("marks each placed point while more can be added", async () => {
    expect(await drawLine({ ...draft, pen: null }, 10, 13)).toBe(false);
    expect(
      await drawLine({ ...draft, pen: null, isMulti: false }, 10, 13),
    ).toBe(true);
  });
});
