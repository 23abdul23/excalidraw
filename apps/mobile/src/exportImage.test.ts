import { inflateSync } from "node:zlib";

import { describe, expect, it, vi } from "vitest";

import { applyDarkModeFilter, arrayToMap } from "@excalidraw/common";
import { setCustomTextMetricsProvider } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { makeGallery } from "./demo";

import type { SkImage } from "react-native-skia";
import type { ExportOptions } from "./exportImage";

vi.mock("react-native", () => ({ PixelRatio: { get: () => 2 } }));
vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);
await (await import("./testing/skia")).loadFonts();
const { Skia } = await import("react-native-skia");
const { embedSceneInPng, exportPng, exportSvg } = await import("./exportImage");

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const OPTIONS: ExportOptions = {
  format: "png",
  hasBackground: true,
  isDark: false,
  scale: 2,
  hasScene: false,
  isSelectionOnly: false,
};

const elements = makeGallery() as NonDeletedExcalidrawElement[];
const map = arrayToMap(elements);

/** the chunks of a PNG: name and data */
const getChunks = (png: Uint8Array) => {
  const view = new DataView(png.buffer, png.byteOffset);
  const chunks: { name: string; data: Uint8Array }[] = [];
  for (let at = 8; at < png.length; ) {
    const length = view.getUint32(at);
    chunks.push({
      name: String.fromCharCode(...png.subarray(at + 4, at + 8)),
      data: png.subarray(at + 8, at + 8 + length),
    });
    at += length + 12;
  }
  return chunks;
};

const getCorner = async (image: SkImage) =>
  (await image.readPixels(0, 0, {
    width: 1,
    height: 1,
    colorType: 4,
    alphaType: 1,
  })) as Uint8Array;

describe("exportPng", () => {
  it("draws everything at the scale, with the paper or without", async () => {
    const png = (await exportPng(elements, map, new Map(), OPTIONS))!;
    const image = Skia.Image.MakeFromEncoded(Skia.Data.fromBytes(png))!;
    // (the gallery is about 970 wide, padding included)
    expect(image.width()).toBeGreaterThan(1900);
    expect(image.width()).toBeLessThan(2100);
    expect([...(await getCorner(image))]).toEqual([255, 255, 255, 255]);

    const clear = (await exportPng(elements, map, new Map(), {
      ...OPTIONS,
      hasBackground: false,
      scale: 1,
    }))!;
    const clearImage = Skia.Image.MakeFromEncoded(Skia.Data.fromBytes(clear))!;
    expect(clearImage.width()).toBeCloseTo(image.width() / 2, -1);
    expect((await getCorner(clearImage))[3]).toBe(0);
    expect(await exportPng([], map, new Map(), OPTIONS)).toBeNull();
    // (the note's canvas colour)
    const pink = (await exportPng(elements.slice(0, 1), map, new Map(), {
      ...OPTIONS,
      scale: 1,
      paper: "#ffc9c9",
    }))!;
    expect([
      ...(await getCorner(
        Skia.Image.MakeFromEncoded(Skia.Data.fromBytes(pink))!,
      )),
    ]).toEqual([255, 201, 201, 255]);
    // (encoding large PNGs on the CPU is slow while other tests run)
  }, 60_000);

  it("puts the scene in, as the website does", async () => {
    const png = (await exportPng(
      elements.slice(0, 2),
      map,
      new Map(),
      OPTIONS,
    ))!;
    const scene = '{"type":"excalidraw","elements":[]} ✓';
    const withScene = embedSceneInPng(png, scene);
    const chunks = getChunks(withScene);
    expect(chunks.map(({ name }) => name).slice(-2)).toEqual(["tEXt", "IEND"]);
    const text = String.fromCharCode(...chunks.at(-2)!.data);
    const [keyword, json] = text.split("\0");
    expect(keyword).toBe("application/vnd.excalidraw+json");
    const encoded = JSON.parse(json);
    expect(encoded).toMatchObject({ encoding: "bstring", compressed: true });
    expect(
      inflateSync(Buffer.from(encoded.encoded, "latin1")).toString("utf8"),
    ).toBe(scene);
    // (still a picture)
    expect(
      Skia.Image.MakeFromEncoded(Skia.Data.fromBytes(withScene))?.width(),
    ).toBeGreaterThan(0);
  });
});

describe("exportSvg", () => {
  it("is the website's SVG, with the scene inside if asked", async () => {
    const scene = '{"type":"excalidraw","elements":[]} ✓';
    const svg = await exportSvg(elements, {}, OPTIONS, scene);
    expect(svg).toMatch(/^<svg version="1.1" xmlns="http:\/\/www.w3.org/);
    expect(svg).toContain("payload-type:application/vnd.excalidraw+json");
    // (the website's `decodeSvgBase64Payload` reads it so)
    const [, payload] = /<!-- payload-start -->(.*)<!-- payload-end -->/.exec(
      svg,
    )!;
    const encoded = JSON.parse(
      Buffer.from(payload, "base64").toString("latin1"),
    );
    expect(
      inflateSync(Buffer.from(encoded.encoded, "latin1")).toString("utf8"),
    ).toBe(scene);
    expect(svg.match(/<path /g)!.length).toBeGreaterThan(100);
    expect(svg.match(/<text /g)!.length).toBeGreaterThan(10);
    // (a scale makes it larger, the drawing stays the same)
    const [, width] = /width="([\d.]+)"/.exec(svg)!;
    expect(Number(width)).toBeGreaterThan(1900);

    const dark = await exportSvg(
      elements.slice(0, 1),
      {},
      {
        ...OPTIONS,
        isDark: true,
        scale: 1,
      },
      null,
    );
    expect(dark).toContain(`fill="${applyDarkModeFilter("#ffffff", true)}"`);
    expect(dark).not.toContain("payload-type");
    const clear = await exportSvg(
      elements.slice(0, 1),
      {},
      {
        ...OPTIONS,
        hasBackground: false,
      },
      null,
    );
    expect(clear).not.toContain('<rect x="0" y="0"');
  });
});
