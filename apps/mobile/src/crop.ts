// O10: crop an image, by the engine's own crop.
import {
  cropElement,
  getUncroppedImageElement,
  isImageElement,
  newElementWith,
} from "@excalidraw/element";

import type { TransformHandleDirection } from "@excalidraw/element";
import type {
  ElementsMap,
  ExcalidrawImageElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

type Image = NonDeleted<ExcalidrawImageElement>;

/** the image, if that is what's selected on its own */
export const getCroppable = (
  selected: readonly NonDeletedExcalidrawElement[],
): Image | null =>
  selected.length === 1 && isImageElement(selected[0]) ? selected[0] : null;

/**
 * The image cropped by a side or corner handle dragged to a point, as the
 * website's crop editor does (dragging out uncrops, up to the picture's edge).
 */
export const cropImage = (
  image: Image,
  elementsMap: ElementsMap,
  handle: TransformHandleDirection,
  /** of the picture, in pixels */
  natural: { width: number; height: number },
  point: { x: number; y: number },
  keepRatio: boolean,
) =>
  newElementWith(
    image,
    cropElement(
      image,
      elementsMap,
      handle,
      natural.width,
      natural.height,
      point.x,
      point.y,
      { shouldMaintainAspectRatio: keepRatio },
    ),
  );

/** The whole picture again, where the cropped part was. */
export const resetCrop = (image: Image, elementsMap: ElementsMap) => {
  const { x, y, width, height } = getUncroppedImageElement(image, elementsMap);
  return newElementWith(image, { x, y, width, height, crop: null });
};
