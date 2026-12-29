import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from "expo-image-picker";
import { Skia } from "react-native-skia";

import type { SkImage } from "react-native-skia";

export type PictureSource = "photos" | "camera";

/**
 * A photo from Android's photo picker (no permission needed) or taken with
 * the camera app, decoded. Null if the user goes back without one; a message
 * if it can't be had.
 */
export const pickPicture = async (
  source: PictureSource,
): Promise<{ image: SkImage; mimeType: string } | { error: string } | null> => {
  if (source === "camera" && !(await requestCameraPermissionsAsync()).granted) {
    return { error: "The camera isn't allowed for this app" };
  }
  const options = { mediaTypes: ["images" as const], quality: 1 };
  const result = await (source === "camera"
    ? launchCameraAsync(options)
    : launchImageLibraryAsync(options));
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) {
    return null;
  }
  const image = Skia.Image.MakeFromEncoded(await Skia.Data.fromURI(asset.uri));
  return image
    ? { image, mimeType: asset.mimeType ?? "" }
    : { error: "This picture can't be read" };
};
