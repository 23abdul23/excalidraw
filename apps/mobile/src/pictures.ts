// T18: photos from Android's photo picker or the camera, as image elements.
import { MIME_TYPES } from "@excalidraw/common";
import { newImageElement } from "@excalidraw/element";
import { CryptoDigestAlgorithm, digest } from "expo-crypto";
import { FilterMode, ImageFormat, MipmapMode, Skia } from "react-native-skia";

import type { FileId } from "@excalidraw/element/types";

import type { SkImage } from "react-native-skia";
import type { StoredFile } from "./storage/notes";

/** the website's largest picture side (DEFAULT_MAX_IMAGE_WIDTH_OR_HEIGHT) */
export const MAX_PICTURE_SIZE = 1440;
const JPEG_QUALITY = 90;

/**
 * The picture's file: scaled down to MAX_PICTURE_SIZE on its longer side, and
 * encoded again, which leaves out its metadata (such as where a photo was
 * taken). PNG stays PNG, for its transparency; the rest becomes JPEG.
 */
export const toPictureFile = async (image: SkImage, mimeType: string) => {
  const scale = Math.min(
    1,
    MAX_PICTURE_SIZE / Math.max(image.width(), image.height()),
  );
  const width = Math.max(1, Math.round(image.width() * scale));
  const height = Math.max(1, Math.round(image.height() * scale));
  const surface = Skia.Surface.MakeRaster(width, height);
  if (!surface) {
    throw new Error(`Can't make a ${width} x ${height} picture`);
  }
  surface
    .getCanvas()
    .drawImageRectOptions(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(0, 0, width, height),
      FilterMode.Linear,
      MipmapMode.Linear,
    );
  surface.flush();
  const isPng = mimeType === MIME_TYPES.png;
  const file: StoredFile = {
    mimeType: isPng ? MIME_TYPES.png : MIME_TYPES.jpg,
    bytes: await surface
      .makeImageSnapshot()
      .encodeToBytes(
        isPng ? ImageFormat.PNG : ImageFormat.JPEG,
        isPng ? 100 : JPEG_QUALITY,
      ),
  };
  return { file, width, height };
};

/** The file's id, as the website makes it: the SHA-1 of its bytes, in hex. */
export const getFileId = async (bytes: Uint8Array) =>
  [
    ...new Uint8Array(
      await digest(
        CryptoDigestAlgorithm.SHA1,
        bytes as Uint8Array<ArrayBuffer>,
      ),
    ),
  ]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("") as FileId;

/**
 * A picture placed in the middle of what is shown, at its own size, or
 * smaller to fit in most of the view.
 */
export const pictureToElement = (
  fileId: FileId,
  picture: { width: number; height: number },
  view: { x: number; y: number; width: number; height: number },
) => {
  const scale = Math.min(
    1,
    (0.8 * view.width) / picture.width,
    (0.8 * view.height) / picture.height,
  );
  const width = picture.width * scale;
  const height = picture.height * scale;
  return newImageElement({
    type: "image",
    fileId,
    status: "saved",
    x: view.x + (view.width - width) / 2,
    y: view.y + (view.height - height) / 2,
    width,
    height,
  });
};
