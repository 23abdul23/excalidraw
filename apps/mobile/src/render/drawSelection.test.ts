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
    const row = await drawRow(
      100,
      [],
      { x0: 80, y0: 80, x1: 20, y1: 20, loop: null },
      2,
    );
    expect(isWhite(row[100])).toBe(false);
    expect(isWhite(row[180])).toBe(true);
  });

  it("tints the lasso's loop", async () => {
    // a triangle from 10, 10 down to 10..90 at y 90; row 100 (y 50) is 10..50
    const loop = [10, 10, 90, 90, 10, 90];
    const row = await drawRow(
      100,
      [],
      { x0: 10, y0: 10, x1: 10, y1: 90, loop },
      2,
    );
    expect(isWhite(row[60])).toBe(false);
    expect(isWhite(row[140])).toBe(true);
  });

  it("draws a dashed box around a selected element, with some space", async () => {
    // the element is 25..75; 6 dp of space is 3 page units, so 6 pixels at 2x
    // (a row between the handles)
    const row = await drawRow(70, [[25, 25, 75, 75, 0]], null, 2);
    const drawn = row.flatMap((color, x) => (isWhite(color) ? [] : [x]));
    expect(Math.min(...drawn)).toBeGreaterThanOrEqual(40);
    expect(Math.min(...drawn)).toBeLessThan(46);
    expect(Math.max(...drawn)).toBeGreaterThan(154);
    expect(isWhite(row[100])).toBe(true);
  });
});

describe("drawSelection handles", () => {
  it("draws white handles on the sides of one element, not of several", async () => {
    // the side handles are at y 50, 6 dp (3 units) outside of 25..75
    const one = await drawRow(100, [[25, 25, 75, 75, 0]], null, 2);
    const white = ([r, g, b]: number[]) => r > 250 && g > 250 && b > 250;
    const drawn = one.flatMap((color, x) => (white(color) ? [] : [x]));
    expect(Math.min(...drawn)).toBeLessThan(40);
    const several = await drawRow(
      100,
      [
        [25, 25, 40, 75, 0],
        [60, 25, 75, 75, 0],
      ],
      null,
      2,
    );
    const drawnSeveral = several.flatMap((color, x) =>
      white(color) ? [] : [x],
    );
    expect(Math.min(...drawnSeveral)).toBeGreaterThanOrEqual(36);
  });
});

describe("drawSelection while moving", () => {
  it("draws the moved elements and boxes", async () => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, 100, 100));
    const paint = Skia.Paint();
    paint.setColor(Skia.Color("black"));
    canvas.drawRect(Skia.XYWHRect(10, 40, 10, 10), paint);
    const picture = recorder.finishRecordingAsPicture();
    const row = await drawRow(90, [[10, 40, 20, 50, 0]], null, 2, {
      handle: "move",
      start: { x: 0, y: 0 },
      point: { x: 50, y: 0 },
      frame: [10, 40, 20, 50, 0],
      keepRatio: false,
      fromCenter: false,
      pictures: [picture],
    });
    // the square is at 60..70, so 120..140 at 2x
    expect(row[130]).toEqual([0, 0, 0]);
    expect(isWhite(row[30])).toBe(true);
  });

  it("shows a resize and a turn while the handle moves", async () => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, 100, 100));
    const paint = Skia.Paint();
    paint.setColor(Skia.Color("black"));
    canvas.drawRect(Skia.XYWHRect(10, 10, 10, 10), paint);
    const picture = recorder.finishRecordingAsPicture();
    const frame: [number, number, number, number, number] = [10, 10, 20, 20, 0];
    // the corner dragged from 20 to 30: twice as big, from the other corner
    const resized = await drawRow(50, [frame], null, 2, {
      handle: "se",
      start: { x: 20, y: 20 },
      point: { x: 30, y: 30 },
      frame,
      keepRatio: false,
      fromCenter: false,
      pictures: [picture],
    });
    expect(resized[50]).toEqual([0, 0, 0]);
    expect(isWhite(resized[90])).toBe(true);
    // turned a half around its centre (15, 15): still where it was
    const turned = await drawRow(30, [frame], null, 2, {
      handle: "rotation",
      start: { x: 15, y: 0 },
      point: { x: 15, y: 30 },
      frame,
      keepRatio: false,
      fromCenter: false,
      pictures: [picture],
    });
    expect(turned[30]).toEqual([0, 0, 0]);
    // from the centre, keeping the ratio: the side dragged 5 to the right
    // makes it twice as big both ways around (15, 15), so 5..25
    const centred = await drawRow(14, [frame], null, 2, {
      handle: "e",
      start: { x: 20, y: 15 },
      point: { x: 25, y: 15 },
      frame,
      keepRatio: true,
      fromCenter: true,
      pictures: [picture],
    });
    expect(centred[14]).toEqual([0, 0, 0]);
    expect(centred[46]).toEqual([0, 0, 0]);
  });
});
