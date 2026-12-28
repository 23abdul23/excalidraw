import { describe, expect, it } from "vitest";

import { getDemoName, makeGallery, openDemo } from "./demo";

describe("demo scenes", () => {
  it("opens only for the demo links", () => {
    expect(getDemoName("excalli://demo/gallery")).toBe("gallery");
    expect(getDemoName("excalli://demo/blank/")).toBe("blank");
    expect(getDemoName("excalli://demo/other")).toBeNull();
    expect(getDemoName("https://demo/gallery")).toBeNull();
    expect(getDemoName(null)).toBeNull();
    expect(getDemoName(undefined)).toBeNull();
  });

  it("saves nothing", async () => {
    const { elements, save } = openDemo("blank");
    expect(elements).toEqual([]);
    expect(await save(makeGallery() as never)).toEqual([]);
  });

  it("looks the same every time, in order", () => {
    const strip = (elements: ReturnType<typeof makeGallery>) =>
      elements.map(({ id, versionNonce, updated, ...rest }) => rest);
    const gallery = makeGallery();
    expect(strip(makeGallery())).toEqual(strip(gallery));
    const indices = gallery.map(({ index }) => index!);
    expect([...indices].sort()).toEqual(indices);
    expect(new Set(gallery.map(({ type }) => type))).toEqual(
      new Set(["rectangle", "diamond", "ellipse", "line", "arrow", "freedraw"]),
    );
  });
});
