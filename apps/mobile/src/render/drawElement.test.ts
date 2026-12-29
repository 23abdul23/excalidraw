import { writeFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { applyDarkModeFilter, arrayToMap } from "@excalidraw/common";

import type {
  ExcalidrawImageElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { makeGallery, openDemo } from "../demo";
import { toShown } from "../theme";

import { canDraw, toPageItem } from "./drawElement";
import { decodeImage } from "./images";

import type { SkCanvas } from "react-native-skia";

vi.mock("react-native", () => ({ PixelRatio: { get: () => 2 } }));

vi.mock("react-native-skia", () =>
  import("../testing/skia").then((skia) => skia.loadSkia()),
);

await (await import("../testing/skia")).loadFonts();
const { Skia, ClipOp } = await import("react-native-skia");

const gallery = makeGallery() as NonDeletedExcalidrawElement[];
const elementsMap = arrayToMap(gallery);
const pictures = gallery.filter(({ type }) => type === "image") as (
  | NonDeletedExcalidrawElement
  | ExcalidrawImageElement
)[] as (NonDeletedExcalidrawElement & ExcalidrawImageElement)[];
const fileId = pictures[0].fileId!;
const images = new Map([
  [
    fileId,
    decodeImage(
      (await openDemo({
        name: "gallery",
        part: null,
      }).getFile(fileId))!,
    ),
  ],
]);

const WIDTH = 1000;
const HEIGHT = 2000;

const draw = (paint: (canvas: SkCanvas) => void) => {
  const surface = Skia.Surface.MakeRaster(WIDTH, HEIGHT)!;
  const canvas = surface.getCanvas();
  canvas.drawColor(Skia.Color("white"));
  paint(canvas);
  surface.flush();
  return surface.makeImageSnapshot();
};

const countInk = (pixels: Uint8Array) => {
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i] < 200 || pixels[i + 1] < 200 || pixels[i + 2] < 200) {
      count++;
    }
  }
  return count;
};

/** (a clip changes the anti-aliasing a little) */
const countDifferences = (a: Uint8Array, b: Uint8Array) => {
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > 32) {
      count++;
    }
  }
  return count;
};

describe("drawElement", () => {
  it("draws every element of the gallery, inside its bounds", async () => {
    for (const element of gallery) {
      expect(canDraw(element), element.type).toBe(true);
      const { picture, bounds } = toPageItem(element, elementsMap, images);
      const free = draw((canvas) => canvas.drawPicture(picture));
      const clipped = draw((canvas) => {
        canvas.clipRect(
          Skia.XYWHRect(
            bounds.left,
            bounds.top,
            bounds.right - bounds.left,
            bounds.bottom - bounds.top,
          ),
          ClipOp.Intersect,
          true,
        );
        canvas.drawPicture(picture);
      });
      const pixels = (await free.readPixels()) as Uint8Array;
      // (Liberation Sans is Android's sans-serif, which these tests lack)
      // (nor an embed's light card with its address in sans-serif: below)
      if (
        !("fontFamily" in element && element.fontFamily === 9) &&
        element.type !== "embeddable"
      ) {
        expect(countInk(pixels), element.type).toBeGreaterThan(50);
      }
      expect(
        countDifferences(pixels, (await clipped.readPixels()) as Uint8Array),
        `${element.type} ${element.id}`,
      ).toBe(0);
    }
  }, 30_000);

  it("cuts what is in a frame off at the frame's edge", async () => {
    const child = gallery.find(({ frameId }) => frameId)!;
    const frame = elementsMap.get(child.frameId!)!;
    const { picture } = toPageItem(child, elementsMap);
    const image = draw((canvas) => canvas.drawPicture(picture));
    const isInked = async (x: number) =>
      countInk(
        (await image.readPixels(x, child.y + child.height / 2, {
          width: 1,
          height: 1,
          alphaType: 1,
          colorType: 4,
        })) as Uint8Array,
      ) > 0;
    expect(await isInked(frame.x + frame.width - 20)).toBe(true);
    expect(await isInked(frame.x + frame.width + 20)).toBe(false);
  });

  it("draws a web embed as the website's grey card", async () => {
    const embed = gallery.find(({ type }) => type === "embeddable")!;
    const { picture } = toPageItem(embed, elementsMap);
    // (a small surface: the full-size ones use up canvaskit's memory)
    const surface = Skia.Surface.MakeRaster(1, 1)!;
    const canvas = surface.getCanvas();
    canvas.drawColor(Skia.Color("white"));
    canvas.translate(-(embed.x + 10), -(embed.y + embed.height / 2));
    canvas.drawPicture(picture);
    surface.flush();
    const pixel = (await surface
      .makeImageSnapshot()
      .readPixels()) as Uint8Array;
    // #d3d3d3, the engine's card for an embed that isn't run
    expect([...pixel.slice(0, 3)]).toEqual([0xd3, 0xd3, 0xd3]);
  });

  it("turns an element about its centre", () => {
    const [rectangle] = gallery;
    const turned = { ...rectangle, angle: Math.PI / 2 } as typeof rectangle;
    const { bounds } = toPageItem(turned, elementsMap);
    const cx = rectangle.x + rectangle.width / 2;
    const cy = rectangle.y + rectangle.height / 2;
    // now as high as it was wide
    expect((bounds.top + bounds.bottom) / 2).toBeCloseTo(cy, 0);
    expect((bounds.left + bounds.right) / 2).toBeCloseTo(cx, 0);
    expect(bounds.bottom - bounds.top).toBeGreaterThan(rectangle.width);
    expect(bounds.right - bounds.left).toBeLessThan(rectangle.width);
  });

  it("draws with the element's opacity", async () => {
    const solid = gallery.find(
      ({ fillStyle, opacity }) => fillStyle === "solid" && opacity === 40,
    )!;
    const middle = async (element: NonDeletedExcalidrawElement) => {
      const { picture } = toPageItem(element, elementsMap);
      const pixels = (await draw((canvas) =>
        canvas.drawPicture(picture),
      ).readPixels(solid.x + solid.width / 2, solid.y + solid.height / 2, {
        width: 1,
        height: 1,
        alphaType: 1,
        colorType: 4,
      })) as Uint8Array;
      return pixels[0];
    };
    const opaque = await middle({ ...solid, opacity: 100 });
    expect(await middle(solid)).toBeGreaterThan(opaque + 50);
  });

  it("draws pictures cropped, flipped, and grey while missing", async () => {
    const colorAt = async (
      element: NonDeletedExcalidrawElement,
      x: number,
      y: number,
      withImages = images,
    ) => {
      const { picture } = toPageItem(element, elementsMap, withImages);
      const pixels = (await draw((canvas) =>
        canvas.drawPicture(picture),
      ).readPixels(element.x + x, element.y + y, {
        width: 1,
        height: 1,
        alphaType: 1,
        colorType: 4,
      })) as Uint8Array;
      return [...pixels.slice(0, 3)];
    };
    const sun = [250, 176, 5];
    const isSun = (color: number[]) =>
      color.every((value, i) => Math.abs(value - sun[i]) < 30);
    const [whole, cropped, flipped] = pictures;
    // the sun is at the top right of the picture (70, 20 of 96 x 64)
    expect(isSun(await colorAt(whole, 105, 30))).toBe(true);
    expect(isSun(await colorAt(cropped, 57, 30))).toBe(true);
    const unturned = { ...flipped, angle: 0 } as typeof flipped;
    expect(isSun(await colorAt(unturned, 144 - 105, 30))).toBe(true);
    expect(isSun(await colorAt(unturned, 105, 30))).toBe(false);
    expect(await colorAt(whole, 72, 48, new Map())).toEqual([231, 231, 231]);
  });

  it("draws in the dark theme as the website does", async () => {
    const solid = gallery.find(
      ({ type, fillStyle }) => type === "rectangle" && fillStyle === "solid",
    )!;
    const { picture } = toPageItem(solid, elementsMap, images, "dark");
    const pixels = (await draw((canvas) =>
      canvas.drawPicture(picture),
    ).readPixels(solid.x + solid.width / 2, solid.y + solid.height / 2, {
      width: 1,
      height: 1,
      alphaType: 1,
      colorType: 4,
    })) as Uint8Array;
    const expected = applyDarkModeFilter(solid.backgroundColor);
    const [r, g, b] = [1, 3, 5].map((i) =>
      parseInt(expected.slice(i, i + 2), 16),
    );
    expect(Math.abs(pixels[0] - r)).toBeLessThan(3);
    expect(Math.abs(pixels[1] - g)).toBeLessThan(3);
    expect(Math.abs(pixels[2] - b)).toBeLessThan(3);
    expect(expected).not.toBe(solid.backgroundColor);
  });

  // GALLERY_PNG=/tmp/gallery.png [GALLERY_THEME=dark] pnpm test drawElement
  it.runIf(process.env.GALLERY_PNG)(
    "saves the gallery as a picture",
    async () => {
      const theme = process.env.GALLERY_THEME === "dark" ? "dark" : "light";
      const image = draw((canvas) => {
        canvas.drawColor(Skia.Color(toShown("#ffffff", theme)));
        for (const element of gallery) {
          canvas.drawPicture(
            toPageItem(element, elementsMap, images, theme).picture,
          );
        }
      });
      writeFileSync(process.env.GALLERY_PNG!, await image.encodeToBytes());
    },
  );
});
