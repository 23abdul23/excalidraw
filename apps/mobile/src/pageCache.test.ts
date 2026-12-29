import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { drawPage, LIGHT_PAGE, PAGE_WIDTH, PageCache } from "./pageCache";
import { toPageItem } from "./render/drawElement";
import { DEFAULT_PEN, strokeToElement } from "./strokes";

import type { PagePosition } from "../modules/pen";
import type { Layer, PageItem } from "./pageCache";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { SkImage, SkSurface } from "react-native-skia";

const { surfaces } = vi.hoisted(() => ({ surfaces: [] as SkSurface[] }));

vi.mock("react-native", () => ({ PixelRatio: { get: () => 2 } }));

// Real Skia, compiled to WebAssembly and drawing on the CPU
vi.mock("react-native-skia", async () => {
  const { createRequire } = await import("node:module");
  const requireHere = createRequire(import.meta.url);
  const root = requireHere
    .resolve("react-native-skia/package.json")
    .replace("package.json", "");
  const requireSkia = createRequire(`${root}package.json`);
  const init = requireSkia("canvaskit-wasm/bin/full/canvaskit");
  const { JsiSkApi } = requireSkia(`${root}lib/commonjs/skia/web`);
  const types = requireSkia(`${root}lib/commonjs/skia/types`);
  const Skia = JsiSkApi(await init());
  Skia.Surface.MakeOffscreen = (width: number, height: number) => {
    const surface = Skia.Surface.MakeRaster(width, height);
    // on a device this image shares the surface's texture; see `render`
    surface.asImage = () => surface;
    surfaces.push(surface);
    return surface;
  };
  return { ...types, Skia };
});

const { Skia } = await import("react-native-skia");

const VIEW = {
  width: 600,
  height: 400,
  page: { left: -600, top: -400, right: 1600, bottom: 20000 },
  content: { left: 0, top: 0, right: 1000, bottom: 19000 },
};

const makeStroke = (
  points: [x: number, y: number][],
  color = "#1e1e1e",
  index = "a0",
): PageItem => {
  const element = strokeToElement(
    points.flatMap(([x, y]) => [x, y, 0.5]),
    false,
    { ...DEFAULT_PEN, color },
  );
  return {
    ...toPageItem(element as NonDeletedExcalidrawElement, new Map()),
    index,
  };
};

// crosses the edge between two bands (at 256), and is on the screen
const wave = makeStroke(
  Array.from({ length: 80 }, (_, i) => [
    100 + 5 * i,
    250 + 40 * Math.sin(i / 5),
  ]),
);
const line = makeStroke([
  [300, 100],
  [400, 160],
  [500, 220],
]);

let layers: Layer[];
let cache: PageCache;

const readPixels = (
  draw: (canvas: ReturnType<SkSurface["getCanvas"]>) => void,
) => {
  const surface = Skia.Surface.MakeRaster(2 * VIEW.width, 2 * VIEW.height);
  const canvas = surface.getCanvas();
  canvas.scale(2, 2);
  draw(canvas);
  surface.flush();
  const pixels = surface.makeImageSnapshot().readPixels();
  surface.dispose();
  return pixels;
};

/** the screen as the app shows it */
const render = (position: PagePosition, shown = layers) =>
  readPixels((canvas) =>
    drawPage(
      canvas,
      shown.map(({ image, bounds }) => ({
        image: (image as unknown as SkSurface).makeImageSnapshot() as SkImage,
        bounds,
      })),
      position,
      { ...VIEW, colors: LIGHT_PAGE },
    ),
  );

/** the same, with the strokes drawn directly */
const renderDirectly = (
  strokes: PageItem[],
  { x, y, scale }: Omit<PagePosition, "isMoving">,
) =>
  readPixels((canvas) => {
    canvas.drawColor(Skia.Color("white"));
    canvas.translate(x, y);
    canvas.scale(scale, scale);
    strokes.forEach(({ picture }) => canvas.drawPicture(picture));
  });

/** how many pixels differ by more than the rounding of a stroke's edge */
const getDifference = async (
  pixels: ReturnType<typeof render>,
  otherPixels: ReturnType<typeof render>,
) => {
  const a = (await pixels) as Uint8Array;
  const b = (await otherPixels) as Uint8Array;
  expect(a.length).toBe(4 * 4 * VIEW.width * VIEW.height);
  expect(b.length).toBe(a.length);
  let different = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i] - b[i]) > 32) {
      different++;
    }
  }
  return different;
};

const goTo = (position: Omit<PagePosition, "isMoving">, isMoving = false) => {
  const newPosition = { ...position, isMoving };
  cache.setPosition(newPosition);
  vi.runAllTimers();
  return newPosition;
};

beforeEach(() => {
  vi.useFakeTimers();
  surfaces.length = 0;
  layers = [];
  cache = new PageCache((newLayers) => (layers = newLayers));
  cache.setView(VIEW);
});

afterEach(() => {
  vi.useRealTimers();
  surfaces.forEach((surface) => surface.dispose());
});

describe("PageCache", () => {
  it("shows strokes that were there before and ones that come later", async () => {
    cache.add([wave]);
    const position = goTo({ x: 0, y: 0, scale: 1 });
    expect(
      await getDifference(render(position), renderDirectly([wave], position)),
    ).toBe(0);
    cache.add([line]);
    const pixels = render(position);
    expect(
      await getDifference(pixels, renderDirectly([wave, line], position)),
    ).toBe(0);
    // (the comparison would notice a missing stroke)
    expect(
      await getDifference(pixels, renderDirectly([wave], position)),
    ).toBeGreaterThan(500);
  });

  it("removes strokes, and keeps what they crossed", async () => {
    cache.add([wave, line]);
    const position = goTo({ x: 0, y: 0, scale: 1 });
    cache.remove([wave]);
    expect(
      await getDifference(render(position), renderDirectly([line], position)),
    ).toBe(0);
  });

  it.each([1, 2])(
    "puts a stroke back below those that were over it, at zoom %i",
    async (scale) => {
      const below = makeStroke([[300, 150], [300, 350]], "#e03131", "a1"); // prettier-ignore
      const above = makeStroke([[200, 250], [400, 250]], "#1971c2", "a2"); // prettier-ignore
      cache.add([above, below]);
      const position = goTo({ x: -100, y: -100, scale });
      const expected = renderDirectly([below, above], position);
      expect(await getDifference(render(position), expected)).toBe(0);
      cache.remove([below]);
      cache.add([below]);
      expect(await getDifference(render(position), expected)).toBe(0);
      expect(
        await getDifference(expected, renderDirectly([above, below], position)),
      ).toBeGreaterThan(20);
    },
  );

  it("is sharp when zoomed in, also for new and removed strokes", async () => {
    cache.add([wave]);
    const position = goTo({ x: -900, y: -350, scale: 3 });
    expect(
      await getDifference(render(position), renderDirectly([wave], position)),
    ).toBe(0);
    cache.add([line]);
    expect(
      await getDifference(
        render(position),
        renderDirectly([wave, line], position),
      ),
    ).toBe(0);
    cache.remove([wave]);
    expect(
      await getDifference(render(position), renderDirectly([line], position)),
    ).toBe(0);
  });

  it("goes back to the bands at 100% zoom", async () => {
    cache.add([wave]);
    goTo({ x: -900, y: -350, scale: 3 });
    const position = goTo({ x: 0, y: -40, scale: 1 });
    expect(
      await getDifference(render(position), renderDirectly([wave], position)),
    ).toBe(0);
  });

  it("shows content left of and above 0, once the content has grown", async () => {
    cache.add([wave]);
    goTo({ x: 0, y: 0, scale: 1 });
    const beyond = makeStroke([
      [-300, -200],
      [-200, -120],
      [-100, -60],
    ]);
    cache.add([beyond]);
    cache.setView({
      ...VIEW,
      content: { left: -500, top: -256, right: 1000, bottom: 19000 },
    });
    // the bands already drawn now cover the wider content
    const getBands = () =>
      layers.filter(({ bounds }) => bounds.bottom - bounds.top === 256);
    const bands = getBands();
    expect(bands.length).toBeGreaterThan(0);
    expect(bands.every(({ bounds }) => bounds.left === -500)).toBe(true);
    const position = goTo({ x: 400, y: 300, scale: 1 });
    expect(
      await getDifference(
        render(position),
        renderDirectly([wave, beyond], position),
      ),
    ).toBe(0);
    // the bands alone, blurred, show it too
    expect(
      await getDifference(
        readPixels((canvas) => canvas.drawColor(Skia.Color("white"))),
        render(position, getBands()),
      ),
    ).toBeGreaterThan(100);
  });

  it("allocates a fixed number of surfaces, wherever the page goes", async () => {
    cache.add([wave]);
    for (let y = 0; y > -18000; y -= 700) {
      goTo({ x: 0, y, scale: 1 }, true);
    }
    for (const scale of [2, 5, 10, 3, 1, 4]) {
      goTo({ x: 0, y: 0, scale });
    }
    // 24 bands, 2 for the detail
    expect(surfaces.length).toBe(26);
    expect(surfaces[0].width()).toBe(2 * PAGE_WIDTH);
    const position = goTo({ x: 0, y: 0, scale: 1 });
    expect(
      await getDifference(render(position), renderDirectly([wave], position)),
    ).toBe(0);
  });
});
