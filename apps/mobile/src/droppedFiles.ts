// E05: pictures pasted or dropped from other apps (split screen), and
// `.excalidraw` files dropped on the app.
import { MIME_TYPES } from "@excalidraw/common";
import { Skia } from "react-native-skia";

import { Files } from "../modules/files";

import type { SkImage } from "react-native-skia";
import type { DroppedItem } from "../modules/files";

export type PictureData = { image: SkImage; mimeType: string };

const decode = (data: ReturnType<typeof Skia.Data.fromBytes>) => {
  try {
    return Skia.Image.MakeFromEncoded(data);
  } catch {
    return null;
  }
};

/** a file of a scene or a library, by its type or its name */
export const isSceneFile = ({
  mimeType,
  name,
}: {
  mimeType: string;
  name: string;
}) =>
  mimeType === MIME_TYPES.excalidraw ||
  mimeType === MIME_TYPES.excalidrawlib ||
  /\.(excalidraw|excalidrawlib)$/i.test(name);

/** What was dropped: its pictures, and the scene files to open. */
export const sortDropped = async (items: readonly DroppedItem[]) => {
  const pictures: PictureData[] = [];
  const files: { uri: string; name: string }[] = [];
  let unreadable = 0;
  for (const item of items) {
    if (!("uri" in item)) {
      continue;
    }
    if (isSceneFile(item)) {
      files.push(item);
    } else if (item.mimeType.startsWith("image/")) {
      const image = decode(await Skia.Data.fromURI(item.uri));
      if (image) {
        pictures.push({ image, mimeType: item.mimeType });
      } else {
        unreadable++;
      }
    }
  }
  return { pictures, files, unreadable };
};

/** The picture copied in another app; a message if there is none. */
export const getPastedPicture = async (): Promise<
  PictureData | { error: string }
> => {
  const pasted = await Files.pasteFile();
  if (!pasted?.mimeType.startsWith("image/")) {
    return { error: "There is no picture to paste" };
  }
  const image = decode(Skia.Data.fromBytes(pasted.bytes));
  return image
    ? { image, mimeType: pasted.mimeType }
    : { error: "This picture can't be read" };
};
