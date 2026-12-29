import { describe, expect, it, vi } from "vitest";

const pasted = vi.hoisted(() => ({
  value: null as { mimeType: string; bytes: Uint8Array } | null,
}));

vi.mock("../modules/files", () => ({
  Files: { pasteFile: async () => pasted.value },
}));
vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);
const { Skia, ImageFormat } = await import("react-native-skia");
const { getPastedPicture, isSceneFile, sortDropped } = await import(
  "./droppedFiles"
);

const makePng = async () => {
  const surface = Skia.Surface.MakeRaster(3, 2)!;
  surface.getCanvas().clear(Skia.Color("red"));
  return surface.makeImageSnapshot().encodeToBytes(ImageFormat.PNG, 100);
};

describe("getPastedPicture", () => {
  it("gives the picture copied in another app, or a message", async () => {
    pasted.value = { mimeType: "image/png", bytes: await makePng() };
    const picture = await getPastedPicture();
    expect("image" in picture && picture.image.width()).toBe(3);

    pasted.value = { mimeType: "image/png", bytes: new Uint8Array([1, 2]) };
    expect(await getPastedPicture()).toEqual({
      error: "This picture can't be read",
    });
    pasted.value = { mimeType: "text/plain", bytes: new Uint8Array([1]) };
    expect(await getPastedPicture()).toEqual({
      error: "There is no picture to paste",
    });
    pasted.value = null;
    expect(await getPastedPicture()).toHaveProperty("error");
  });
});

describe("sortDropped", () => {
  it("opens scene files, by type or name, and leaves text and others", async () => {
    expect(
      isSceneFile({
        mimeType: "application/octet-stream",
        name: "a.excalidraw",
      }),
    ).toBe(true);
    expect(isSceneFile({ mimeType: "application/pdf", name: "a.pdf" })).toBe(
      false,
    );
    const scene = {
      uri: "file:///cache/dropped/0",
      mimeType: "application/vnd.excalidraw+json",
      name: "Plan.excalidraw",
    };
    expect(
      await sortDropped([
        scene,
        { text: "hello" },
        { uri: "file:///x", mimeType: "application/pdf", name: "a.pdf" },
      ]),
    ).toEqual({ pictures: [], files: [scene], unreadable: 0 });
  });
});
