import { createHash } from "node:crypto";

import { describe, expect, it, vi } from "vitest";

import { MIME_TYPES } from "@excalidraw/common";

import type { FileId } from "@excalidraw/element/types";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);
vi.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA1: "SHA-1" },
  digest: async (_: string, bytes: Uint8Array) =>
    new Uint8Array(createHash("sha1").update(bytes).digest()).buffer,
}));

const { Skia } = await import("react-native-skia");
const { getFileId, MAX_PICTURE_SIZE, pictureToElement, toPictureFile } =
  await import("./pictures");

const makeImage = (width: number, height: number) => {
  const surface = Skia.Surface.MakeRaster(width, height)!;
  surface.getCanvas().drawColor(Skia.Color("tomato"));
  surface.flush();
  return surface.makeImageSnapshot();
};

const decode = (bytes: Uint8Array) =>
  Skia.Image.MakeFromEncoded(Skia.Data.fromBytes(bytes))!;

describe("toPictureFile", () => {
  it("scales a large photo down to the website's largest side, as JPEG", async () => {
    const { file, width, height } = await toPictureFile(
      makeImage(3000, 1000),
      MIME_TYPES.jpg,
    );
    expect([width, height]).toEqual([MAX_PICTURE_SIZE, 480]);
    expect(file.mimeType).toBe(MIME_TYPES.jpg);
    // (a JPEG starts with FF D8)
    expect([...file.bytes.slice(0, 2)]).toEqual([0xff, 0xd8]);
    const image = decode(file.bytes);
    expect([image.width(), image.height()]).toEqual([MAX_PICTURE_SIZE, 480]);
  });

  it("keeps a small picture's size, and PNG as PNG", async () => {
    const { file, width, height } = await toPictureFile(
      makeImage(200, 100),
      MIME_TYPES.png,
    );
    expect([width, height]).toEqual([200, 100]);
    expect(file.mimeType).toBe(MIME_TYPES.png);
    expect(decode(file.bytes).width()).toBe(200);
  });
});

describe("getFileId", () => {
  it("is the SHA-1 of the bytes, as on the website", async () => {
    expect(await getFileId(new TextEncoder().encode("abc"))).toBe(
      "a9993e364706816aba3e25717850c26c9cd0d89d",
    );
  });
});

describe("pictureToElement", () => {
  const view = { x: 100, y: 200, width: 1000, height: 800 };

  it("places a picture at its size in the middle of the view", () => {
    expect(
      pictureToElement("f" as FileId, { width: 400, height: 200 }, view),
    ).toMatchObject({
      type: "image",
      fileId: "f",
      status: "saved",
      x: 400,
      y: 500,
      width: 400,
      height: 200,
    });
  });

  it("shrinks a picture larger than the view to fit", () => {
    const element = pictureToElement(
      "f" as FileId,
      { width: 1440, height: 720 },
      view,
    );
    expect(element.width).toBe(800);
    expect(element.height).toBe(400);
  });
});
