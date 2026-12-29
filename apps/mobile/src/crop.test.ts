import { newImageElement } from "@excalidraw/element";
import { describe, expect, it } from "vitest";

import { cropImage, getCroppable, resetCrop } from "./crop";

import type {
  ElementsMap,
  ExcalidrawImageElement,
  NonDeleted,
} from "@excalidraw/element/types";

const image = newImageElement({
  type: "image",
  x: 0,
  y: 0,
  width: 200,
  height: 100,
  fileId: "f" as never,
  status: "saved",
}) as NonDeleted<ExcalidrawImageElement>;
const map = new Map([[image.id, image]]) as unknown as ElementsMap;

describe("crop", () => {
  it("crops by a side handle, and resets", () => {
    expect(getCroppable([image])).toBe(image);
    expect(getCroppable([image, image])).toBe(null);
    const cropped = cropImage(
      image,
      map,
      "e",
      { width: 400, height: 200 },
      { x: 100, y: 50 },
      false,
    );
    expect(cropped).toMatchObject({ x: 0, width: 100, height: 100 });
    // the left half of the picture's pixels
    expect(cropped.crop).toMatchObject({ x: 0, width: 200, height: 200 });
    const reset = resetCrop(cropped, map);
    expect(reset).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
    expect(reset.crop).toBe(null);
  });
});
