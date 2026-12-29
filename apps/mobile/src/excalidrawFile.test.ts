import { describe, expect, it } from "vitest";

import {
  fromDataURL,
  getFileIds,
  parseFile,
  serializeScene,
  toDataURL,
  toFileName,
  toTitle,
} from "./excalidrawFile";

import type { StoredFile } from "./storage/notes";

const PNG: StoredFile = {
  mimeType: "image/png",
  bytes: Uint8Array.from({ length: 70000 }, (_, i) => i % 256),
};

// as the website writes it, with an element of a type the app doesn't know
const WEBSITE_FILE = JSON.stringify({
  type: "excalidraw",
  version: 2,
  source: "https://excalidraw.com",
  elements: [
    { id: "r1", type: "rectangle", x: 1, y: 2, width: 3, height: 4 },
    { id: "f1", type: "future-thing", magic: [1, 2, { deep: true }] },
    { id: "i1", type: "image", fileId: "file1", x: 0, y: 0 },
    "not an element",
  ],
  appState: { viewBackgroundColor: "#ffffff" },
  files: {
    file1: { mimeType: "image/png", id: "file1", dataURL: toDataURL(PNG) },
    broken: { mimeType: "image/png", id: "broken", dataURL: "nope" },
  },
});

describe("parseFile", () => {
  it("keeps every element as it is, unknown types too", () => {
    const opened = parseFile(WEBSITE_FILE, "Plan.excalidraw");
    expect(opened).toMatchObject({ kind: "scene", title: "Plan" });
    if (!("kind" in opened) || opened.kind !== "scene") {
      throw new Error("not a scene");
    }
    expect(opened.elements).toEqual(
      JSON.parse(WEBSITE_FILE).elements.slice(0, 3),
    );
    expect(opened.files).toEqual([["file1", PNG]]);
    expect(opened.appState).toEqual({ viewBackgroundColor: "#ffffff" });
  });

  it("tells other files apart", () => {
    expect(parseFile("{", "a.excalidraw")).toEqual({
      error: "This isn't an Excalidraw file",
    });
    expect(parseFile('{"type":"other"}', "a.json")).toHaveProperty("error");
    expect(
      parseFile('{"type":"excalidraw","elements":{}}', "a.json"),
    ).toHaveProperty("error");
    expect(
      parseFile(
        '{"type":"excalidrawlib","libraryItems":[]}',
        "a.excalidrawlib",
      ),
    ).toMatchObject({ kind: "library" });
    // (an old file without elements is an empty scene)
    expect(parseFile('{"type":"excalidraw"}', "a")).toMatchObject({
      kind: "scene",
      elements: [],
    });
  });
});

describe("serializeScene", () => {
  it("writes the website's format, which opens again unchanged", async () => {
    const opened = parseFile(WEBSITE_FILE, "Plan.excalidraw");
    if (!("kind" in opened) || opened.kind !== "scene") {
      throw new Error("not a scene");
    }
    const files = new Map(opened.files);
    const text = await serializeScene(
      [...opened.elements, { id: "d1", type: "line", isDeleted: true }],
      async (id) => files.get(id) ?? null,
    );
    const data = JSON.parse(text);
    expect(data).toMatchObject({
      type: "excalidraw",
      version: 2,
      appState: { viewBackgroundColor: "#ffffff", gridSize: 20 },
    });
    // (what was deleted doesn't go to others)
    expect(data.elements.map(({ id }: { id: string }) => id)).toEqual([
      "r1",
      "f1",
      "i1",
    ]);
    expect(data.files.file1).toMatchObject({
      id: "file1",
      mimeType: "image/png",
    });
    expect(parseFile(text, "Plan.excalidraw")).toEqual(opened);
  });
});

describe("helpers", () => {
  it("reads data URLs", () => {
    expect(fromDataURL(toDataURL(PNG))).toEqual(PNG);
    expect(
      fromDataURL("data:image/svg+xml;charset=utf-8;base64,PHN2Zz4="),
    ).toEqual({
      mimeType: "image/svg+xml",
      bytes: new TextEncoder().encode("<svg>"),
    });
    expect(fromDataURL(5)).toBeNull();
  });

  it("names files", () => {
    expect(toTitle("My plan.excalidraw")).toBe("My plan");
    expect(toFileName("a/b: c", "excalidraw")).toBe("a b c.excalidraw");
    expect(toFileName("", "png")).toBe("Drawing.png");
    expect(
      getFileIds([
        { type: "image", fileId: "a" },
        { type: "image", fileId: "a" },
        { type: "image", fileId: "b", isDeleted: true },
      ]),
    ).toEqual(["a"]);
  });
});
