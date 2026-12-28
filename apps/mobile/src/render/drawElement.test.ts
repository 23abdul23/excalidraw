import { writeFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { arrayToMap } from "@excalidraw/common";

import { makeGallery, openDemo } from "../demo";

import { canDraw, toPageItem } from "./drawElement";
import { decodeImage } from "./images";

import type {
  ExcalidrawImageElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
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
      (await openDemo({ name: "gallery", part: null }).getFile(fileId))!,
    ),
  ],
]);

const WIDTH = 1000;
const HEIGHT = 1800;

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
      if (!("fontFamily" in element && element.fontFamily === 9)) {
        expect(countInk(pixels), element.type).toBeGreaterThan(50);
      }
      expect(
        countDifferences(pixels, (await clipped.readPixels()) as Uint8Array),
        `${element.type} ${element.id}`,
      ).toBe(0);
    }
  }, 30_000);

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

  // GALLERY_PNG=/tmp/gallery.png pnpm test drawElement
  it.runIf(process.env.GALLERY_PNG)(
    "saves the gallery as a picture",
    async () => {
      const image = draw((canvas) => {
        for (const element of gallery) {
          canvas.drawPicture(toPageItem(element, elementsMap, images).picture);
        }
      });
      writeFileSync(process.env.GALLERY_PNG!, await image.encodeToBytes());
    },
  );
});
