import { COLOR_PALETTE, FRAME_STYLE, THEME } from "@excalidraw/common";
import {
  getElementAbsoluteCoords,
  getArrowheadSize,
  getElementBounds,
  isArrowElement,
  createPlaceholderEmbeddableLabel,
  isFrameLikeElement,
  isIframeLikeElement,
  ShapeCache,
} from "@excalidraw/element";
import {
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
} from "react-native-skia";

import type {
  ElementsMap,
  ExcalidrawFrameLikeElement,
  ExcalidrawFreeDrawElement,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { getFrameTitle } from "../frames";
import { getStrokePath } from "../strokePath";
import { toShown } from "../theme";

import { drawImage } from "./images";
import { drawText } from "./text";
import { drawStickyNote } from "./stickyNote";

import type { PageItem } from "../pageCache";
import type { Theme } from "../theme";
import type { Images } from "./images";
import type { SkCanvas } from "react-native-skia";

/** what the engine's rough.js copy (packages/sloppy) makes of a shape */
type OpSet = {
  type: "path" | "fillPath" | "fillSketch";
  ops: { op: "move" | "bcurveTo" | "lineTo"; data: number[] }[];
};
type Drawable = {
  shape: string;
  sets: OpSet[];
  options: {
    stroke: string;
    strokeWidth: number;
    strokeLineDash?: number[];
    fill?: string;
    fillWeight: number;
    fillLineDash?: number[];
  };
};

/** the types drawn so far; the others are kept, but not shown yet */
const SHAPES = new Set([
  "rectangle",
  "diamond",
  "ellipse",
  "line",
  "arrow",
  "freedraw",
  "text",
  "image",
  "stickynote",
  "frame",
  "embeddable",
  "iframe",
]);

export const canDraw = (element: NonDeletedExcalidrawElement) =>
  SHAPES.has(element.type);

const toPath = ({ ops }: OpSet) => {
  const path = Skia.PathBuilder.Make();
  for (const { op, data } of ops) {
    if (op === "move") {
      path.moveTo(data[0], data[1]);
    } else if (op === "lineTo") {
      path.lineTo(data[0], data[1]);
    } else {
      path.cubicTo(data[0], data[1], data[2], data[3], data[4], data[5]);
    }
  }
  return path;
};

/** as `RoughCanvas.draw` of the engine's rough.js copy (packages/sloppy) */
const drawRough = (canvas: SkCanvas, { sets, options, shape }: Drawable) => {
  for (const set of sets) {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    const path = toPath(set);
    if (set.type === "fillPath") {
      if (!options.fill) {
        continue;
      }
      paint.setColor(Skia.Color(options.fill));
      if (shape === "curve" || shape === "polygon" || shape === "path") {
        path.setFillType(1); // even-odd
      }
    } else {
      const isOutline = set.type === "path";
      const color = isOutline ? options.stroke : options.fill;
      if (!color || color === "none") {
        continue;
      }
      const dash = isOutline ? options.strokeLineDash : options.fillLineDash;
      paint.setColor(Skia.Color(color));
      paint.setStyle(PaintStyle.Stroke);
      paint.setStrokeCap(StrokeCap.Round);
      paint.setStrokeJoin(StrokeJoin.Round);
      paint.setStrokeWidth(
        isOutline
          ? options.strokeWidth
          : options.fillWeight < 0
          ? options.strokeWidth / 2
          : options.fillWeight,
      );
      if (dash?.length) {
        paint.setPathEffect(Skia.PathEffect.MakeDash(dash, 0));
      }
    }
    canvas.drawPath(path.detach(), paint);
  }
};

/** as the website draws on its canvas, in the theme */
const getRenderConfig = (
  theme: Theme,
): Parameters<typeof ShapeCache.generateElementShape>[1] => ({
  isExporting: false,
  canvasBackgroundColor: COLOR_PALETTE.white,
  embedsValidationStatus: new Map(),
  exportTile: undefined,
  theme,
});

const drawFreedraw = (
  canvas: SkCanvas,
  element: ExcalidrawFreeDrawElement,
  theme: Theme,
) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(toShown(element.strokeColor, theme)));
  // (the engine's SVG path of the outline breaks numbers with an exponent)
  const outline = getStrokePath(element);
  if (element.backgroundColor === "transparent") {
    canvas.drawPath(outline, paint);
    return;
  }
  for (const shape of ShapeCache.generateElementShape(
    element,
    getRenderConfig(theme),
  )) {
    if (typeof shape === "string") {
      canvas.drawPath(outline, paint);
    } else {
      drawRough(canvas, shape as Drawable);
    }
  }
};

/**
 * Draws the element in page coordinates, as the website exports it: turned
 * about its centre, with its opacity. Only for the types of `canDraw`.
 */
export const drawElement = (
  canvas: SkCanvas,
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
  images: Images,
  theme: Theme,
) => {
  const [x1, y1, x2, y2] = getElementAbsoluteCoords(element, elementsMap);
  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  if (element.opacity < 100) {
    const layer = Skia.Paint();
    layer.setAlphaf(element.opacity / 100);
    canvas.saveLayer(layer);
  } else {
    canvas.save();
  }
  // in a frame: only what is inside it shows, as on the website
  const frame = element.frameId ? elementsMap.get(element.frameId) : null;
  if (frame && isFrameLikeElement(frame)) {
    canvas.clipRRect(
      Skia.RRectXY(
        Skia.XYWHRect(frame.x, frame.y, frame.width, frame.height),
        FRAME_STYLE.radius,
        FRAME_STYLE.radius,
      ),
      ClipOp.Intersect,
      true,
    );
  }
  canvas.translate(cx, cy);
  canvas.rotate((element.angle * 180) / Math.PI, 0, 0);
  if (element.type === "image") {
    // flipped (after turning, as on the website)
    canvas.scale(element.scale[0], element.scale[1]);
  }
  canvas.translate(element.x - cx, element.y - cy);
  if (element.type === "image") {
    drawImage(canvas, element, element.fileId && images.get(element.fileId));
  } else if (element.type === "freedraw") {
    drawFreedraw(canvas, element, theme);
  } else if (element.type === "text") {
    drawText(canvas, element, theme);
  } else if (element.type === "stickynote") {
    drawStickyNote(canvas, element, theme);
  } else if (isFrameLikeElement(element)) {
    drawFrame(canvas, element, theme);
  } else {
    const shape = ShapeCache.generateElementShape(
      element as Parameters<typeof ShapeCache.generateElementShape>[0],
      getRenderConfig(theme),
    );
    for (const drawable of Array.isArray(shape) ? shape : [shape]) {
      if (drawable) {
        drawRough(canvas, drawable as Drawable);
      }
    }
    if (isIframeLikeElement(element)) {
      // a card with the address, as the website shows an embed it doesn't run
      const label = createPlaceholderEmbeddableLabel(element);
      canvas.translate(label.x - element.x, label.y - element.y);
      drawText(canvas, label as ExcalidrawTextElement, theme);
    }
  }
  canvas.restore();
};

/** A frame's outline and, above it, its name, as the website exports them. */
const drawFrame = (
  canvas: SkCanvas,
  frame: ExcalidrawFrameLikeElement,
  theme: Theme,
) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(FRAME_STYLE.strokeWidth);
  paint.setColor(Skia.Color(toShown(FRAME_STYLE.strokeColor, theme)));
  canvas.drawRRect(
    Skia.RRectXY(
      Skia.XYWHRect(0, 0, frame.width, frame.height),
      FRAME_STYLE.radius,
      FRAME_STYLE.radius,
    ),
    paint,
  );
  const title = getFrameTitle(frame, theme);
  canvas.save();
  canvas.translate(title.x - frame.x, title.y - frame.y);
  drawText(canvas, title, theme);
  canvas.restore();
};

/**
 * room for what is drawn beyond the bounds: the line's width, roughness and
 * arrowheads (which the bounds leave out)
 */
const getMargin = (element: NonDeletedExcalidrawElement) => {
  const heads = isArrowElement(element)
    ? [element.startArrowhead, element.endArrowhead]
    : [];
  return (
    2 * element.strokeWidth +
    4 * element.roughness +
    2 +
    Math.max(0, ...heads.map((head) => (head ? getArrowheadSize(head) : 0)))
  );
};

/** The element, recorded once, to be drawn on the page. */
export const toPageItem = (
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
  images: Images = new Map(),
  theme: Theme = THEME.LIGHT,
): PageItem => {
  const [left, top, right, bottom] = getElementBounds(element, elementsMap);
  const margin = getMargin(element);
  const bounds = {
    left: left - margin,
    // (and a frame's name, above it)
    top:
      top -
      margin -
      (isFrameLikeElement(element) ? getFrameTitle(element, theme).height : 0),
    right: right + margin,
    bottom: bottom + margin,
  };
  const recorder = Skia.PictureRecorder();
  drawElement(
    recorder.beginRecording(
      Skia.XYWHRect(
        bounds.left,
        bounds.top,
        bounds.right - bounds.left,
        bounds.bottom - bounds.top,
      ),
    ),
    element,
    elementsMap,
    images,
    theme,
  );
  return {
    picture: recorder.finishRecordingAsPicture(),
    bounds,
    index: element.index ?? "",
  };
};
