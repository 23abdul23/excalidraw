import { MIME_TYPES } from "@excalidraw/common";
import { getCornerRadius } from "@excalidraw/element";
import { ClipOp, FilterMode, MipmapMode, Skia } from "react-native-skia";

import { logError } from "../errors";

import type { ExcalidrawImageElement } from "@excalidraw/element/types";
import type { SkCanvas, SkImage } from "react-native-skia";
import type { StoredFile } from "../storage/notes";

/** decoded images by file id; null if a file is missing or can't be read */
export type Images = ReadonlyMap<string, SkImage | null>;

/** an SVG is drawn into an image this many times its size, for zooming in */
const SVG_SCALE = 2;
const MAX_SVG_PIXELS = 4096;

/** The image of a file, or null if it can't be read. */
export const decodeImage = (file: StoredFile): SkImage | null => {
  try {
    return decode(file);
  } catch (error) {
    logError(error);
    return null;
  }
};

const decode = ({ mimeType, bytes }: StoredFile) => {
  const data = Skia.Data.fromBytes(bytes);
  if (mimeType !== MIME_TYPES.svg) {
    return Skia.Image.MakeFromEncoded(data);
  }
  const svg = Skia.SVG.MakeFromData(data);
  const scale = Math.min(
    SVG_SCALE,
    MAX_SVG_PIXELS / Math.max(svg.width(), svg.height(), 1),
  );
  const surface = Skia.Surface.MakeRaster(
    Math.ceil(svg.width() * scale),
    Math.ceil(svg.height() * scale),
  );
  const canvas = surface.getCanvas();
  canvas.scale(scale, scale);
  canvas.drawSvg(svg);
  surface.flush();
  return surface.makeImageSnapshot();
};

const placeholderPaint = Skia.Paint();
placeholderPaint.setColor(Skia.Color("#e7e7e7"));

/**
 * Draws an image element from its position, as the website does: the cropped
 * part, with round corners; grey while its file is loading or missing.
 */
export const drawImage = (
  canvas: SkCanvas,
  element: ExcalidrawImageElement,
  image: SkImage | null | undefined,
) => {
  const { width, height, crop } = element;
  const box = Skia.XYWHRect(0, 0, width, height);
  if (!image) {
    canvas.drawRect(box, placeholderPaint);
    return;
  }
  if (element.roundness) {
    const radius = getCornerRadius(Math.min(width, height), element);
    canvas.clipRRect(Skia.RRectXY(box, radius, radius), ClipOp.Intersect, true);
  }
  // (an SVG's image is bigger than its natural size, see `decodeImage`)
  const scale = image.width() / (crop?.naturalWidth ?? image.width());
  const source = crop ?? {
    x: 0,
    y: 0,
    width: image.width() / scale,
    height: image.height() / scale,
  };
  canvas.drawImageRectOptions(
    image,
    Skia.XYWHRect(
      source.x * scale,
      source.y * scale,
      source.width * scale,
      source.height * scale,
    ),
    box,
    FilterMode.Linear,
    MipmapMode.Linear,
  );
};
