import { describe, expect, it, vi } from "vitest";

import { getDemo, makeGallery, openDemo } from "./demo";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

await (await import("./testing/skia")).loadFonts();

describe("demo scenes", () => {
  it("opens only for the demo links", () => {
    expect(getDemo("excalli://demo/gallery")).toEqual({
      name: "gallery",
      part: null,
      theme: null,
      tool: null,
    });
    expect(getDemo("excalli://demo/blank/")).toEqual({
      name: "blank",
      part: null,
      theme: null,
      tool: null,
    });
    expect(getDemo("excalli://demo/gallery?part=2")).toEqual({
      name: "gallery",
      part: 2,
      theme: null,
      tool: null,
    });
    expect(getDemo("excalli://demo/gallery?part=3&theme=dark")).toEqual({
      name: "gallery",
      part: 3,
      theme: "dark",
      tool: null,
    });
    expect(getDemo("excalli://demo/blank?theme=pink&part=x")).toEqual({
      name: "blank",
      part: null,
      theme: null,
      tool: null,
    });
    expect(getDemo("excalli://demo/blank?tool=select")?.tool).toBe("select");
    expect(getDemo("excalli://demo/other")).toBeNull();
    expect(getDemo("https://demo/gallery")).toBeNull();
    expect(getDemo(null)).toBeNull();
    expect(getDemo(undefined)).toBeNull();
  });

  it("saves nothing, and has its picture", async () => {
    const blank = openDemo({
      name: "blank",
      part: null,
    });
    expect(blank.elements).toEqual([]);
    expect(await blank.save(makeGallery() as never)).toEqual([]);
    const gallery = openDemo({
      name: "gallery",
      part: null,
    });
    const fileIds = gallery.elements.flatMap(({ fileId }) =>
      typeof fileId === "string" ? [fileId] : [],
    );
    expect(fileIds).toHaveLength(3);
    const file = await gallery.getFile(fileIds[0]);
    expect(file?.mimeType).toBe("image/png");
    expect(file?.bytes.length).toBeGreaterThan(1000);
    expect(await gallery.getFile("other")).toBeNull();
  });

  it("splits the gallery into parts, each from the top", () => {
    const whole = openDemo({
      name: "gallery",
      part: null,
    }).elements;
    const parts = [1, 2, 3].map(
      (part) => openDemo({ name: "gallery", part }).elements,
    );
    expect(parts.flat()).toHaveLength(whole.length);
    for (const part of parts) {
      expect(Math.min(...part.map(({ y }) => y as number))).toBeLessThan(60);
    }
    expect(openDemo({ name: "gallery", part: 4 }).elements).toEqual([]);
  });

  it("looks the same every time, in order", () => {
    // (ids are random, also those that link a label and its shape, or a frame)
    const strip = (elements: ReturnType<typeof makeGallery>) =>
      elements.map(({ id, versionNonce, updated, boundElements, ...rest }) => ({
        ...rest,
        containerId: "containerId" in rest && !!rest.containerId,
        frameId: !!rest.frameId,
      }));
    const gallery = makeGallery();
    expect(strip(makeGallery())).toEqual(strip(gallery));
    const indices = gallery.map(({ index }) => index!);
    expect([...indices].sort()).toEqual(indices);
    expect(new Set(gallery.map(({ type }) => type))).toEqual(
      new Set([
        "rectangle",
        "diamond",
        "ellipse",
        "line",
        "arrow",
        "freedraw",
        "text",
        "image",
        "stickynote",
        "frame",
        "embeddable",
      ]),
    );
  });
});
