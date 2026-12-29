// E03: PNG and SVG images of a note or of its selection. PNG is drawn by Skia
// off screen with the app's own renderer; SVG by the website's own SVG
// renderer, building it in a small stand-in for the DOM.
import {
  applyDarkModeFilter,
  arrayToMap,
  FRAME_STYLE,
  MIME_TYPES,
  THEME,
} from "@excalidraw/common";
import {
  getCommonBounds,
  getElementAbsoluteCoords,
  isFrameLikeElement,
} from "@excalidraw/element";
import { ImageFormat, Skia } from "react-native-skia";

import { encode } from "excalidraw-encode";

import { getUnion } from "./bands";
import { toPageItem } from "./render/drawElement";
import { SvgDocument } from "./svgDocument";
import { toShown } from "./theme";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import type { Images } from "./render/images";

export type ExportOptions = {
  format: "png" | "svg";
  /** the canvas colour, else transparent */
  hasBackground: boolean;
  /** the note's canvas colour (the website's `viewBackgroundColor`) */
  paper?: string;
  isDark: boolean;
  scale: 1 | 2 | 3;
  /** the scene inside the image, so that Excalidraw can open it again */
  hasScene: boolean;
  isSelectionOnly: boolean;
};

/** the website's default (DEFAULT_EXPORT_PADDING) */
const PADDING = 10;
/** what Android's Skia surfaces and most image viewers handle */
const MAX_SIDE = 16384;
const MAX_PIXELS = 32_000_000;
const getPaper = (color: string | undefined) =>
  !color || color === "transparent" ? "#ffffff" : color;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

const crc32 = (bytes: Uint8Array) => {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const toLatin1 = (text: string) =>
  Uint8Array.from(text, (char) => char.charCodeAt(0) & 0xff);

/**
 * The PNG with the scene in a `tEXt` chunk before its end, as the website's
 * `encodePngMetadata` writes it (keyword: the `.excalidraw` MIME type).
 */
export const embedSceneInPng = (png: Uint8Array, scene: string) => {
  const data = toLatin1(
    `${MIME_TYPES.excalidraw}\0${JSON.stringify(
      encode({ text: scene, compress: true }),
    )}`,
  );
  const chunk = new Uint8Array(data.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(toLatin1("tEXt"), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, -4)));
  // (the last 12 bytes are the end chunk)
  const end = png.length - 12;
  const result = new Uint8Array(png.length + chunk.length);
  result.set(png.subarray(0, end));
  result.set(chunk, end);
  result.set(png.subarray(end), end + chunk.length);
  return result;
};

/** The PNG of these elements, bottom to top; null if there is nothing. */
export const exportPng = async (
  elements: readonly NonDeletedExcalidrawElement[],
  elementsMap: ElementsMap,
  images: Images,
  { hasBackground, isDark, scale, paper }: ExportOptions,
) => {
  const theme = isDark ? THEME.DARK : THEME.LIGHT;
  const items = elements.map((element) =>
    toPageItem(element, elementsMap, images, theme),
  );
  if (!items.length) {
    return null;
  }
  const bounds = items.map((item) => item.bounds).reduce(getUnion);
  const width = bounds.right - bounds.left + 2 * PADDING;
  const height = bounds.bottom - bounds.top + 2 * PADDING;
  // (smaller if it would be too large)
  const pixelScale = Math.min(
    scale,
    MAX_SIDE / width,
    MAX_SIDE / height,
    Math.sqrt(MAX_PIXELS / (width * height)),
  );
  const surface = Skia.Surface.MakeRaster(
    Math.max(1, Math.ceil(width * pixelScale)),
    Math.max(1, Math.ceil(height * pixelScale)),
  );
  if (!surface) {
    throw new Error(`Can't make a ${width} x ${height} image`);
  }
  const canvas = surface.getCanvas();
  canvas.clear(
    hasBackground
      ? Skia.Color(toShown(getPaper(paper), theme))
      : Skia.Color("transparent"),
  );
  canvas.scale(pixelScale, pixelScale);
  canvas.translate(PADDING - bounds.left, PADDING - bounds.top);
  for (const { picture } of items) {
    canvas.drawPicture(picture);
  }
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(ImageFormat.PNG, 100);
};

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The SVG of these elements, as the website's `exportToSvg` builds it with
 * its own renderer (`renderSceneToSvg`); with `scene`, that scene inside, as
 * its `encodeSvgBase64Payload` writes it.
 */
export const exportSvg = async (
  elements: readonly NonDeletedExcalidrawElement[],
  /** the website's files: {id: {id, mimeType, dataURL}} */
  files: Record<string, unknown>,
  { hasBackground, isDark, scale, paper }: ExportOptions,
  scene: string | null,
) => {
  // loaded only now, so that a problem in it can't stop the app
  const [{ renderSceneToSvg }, { rough }] = await Promise.all([
    import("excalidraw-svg"),
    import("excalidraw-sloppy"),
  ]);
  const document = new SvgDocument();
  const elementsMap = arrayToMap(elements);
  const [minX, minY, maxX, maxY] = getCommonBounds(elements, elementsMap);
  const width = maxX - minX + 2 * PADDING;
  const height = maxY - minY + 2 * PADDING;
  const offsetX = PADDING - minX;
  const offsetY = PADDING - minY;

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("version", "1.1");
  svg.setAttribute("xmlns", SVG_NS);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", `${width * scale}`);
  svg.setAttribute("height", `${height * scale}`);
  const metadata = document.createElementNS(SVG_NS, "metadata");
  const defs = document.createElementNS(SVG_NS, "defs");
  svg.appendChild(document.createComment(" svg-source:excalidraw "));
  svg.appendChild(metadata);
  svg.appendChild(defs);

  if (scene !== null) {
    const payload = btoa(JSON.stringify(encode({ text: scene })));
    for (const comment of [
      ` payload-type:${MIME_TYPES.excalidraw} `,
      " payload-version:2 ",
      " payload-start ",
    ]) {
      metadata.appendChild(document.createComment(comment));
    }
    metadata.appendChild(document.createTextNode(payload));
    metadata.appendChild(document.createComment(" payload-end "));
  }

  // what is in a frame is cut off at its edge
  for (const frame of elements.filter(isFrameLikeElement)) {
    const clipPath = document.createElementNS(SVG_NS, "clipPath");
    clipPath.setAttribute("id", frame.id);
    const [x1, y1, x2, y2] = getElementAbsoluteCoords(frame, elementsMap);
    const cx = (x2 - x1) / 2 - (frame.x - x1);
    const cy = (y2 - y1) / 2 - (frame.y - y1);
    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute(
      "transform",
      `translate(${frame.x + offsetX} ${frame.y + offsetY}) rotate(${
        frame.angle
      } ${cx} ${cy})`,
    );
    rect.setAttribute("width", `${frame.width}`);
    rect.setAttribute("height", `${frame.height}`);
    rect.setAttribute("rx", `${FRAME_STYLE.radius}`);
    rect.setAttribute("ry", `${FRAME_STYLE.radius}`);
    clipPath.appendChild(rect);
    defs.appendChild(clipPath);
  }

  if (hasBackground) {
    const rect = document.createElementNS(SVG_NS, "rect");
    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", `${width}`);
    rect.setAttribute("height", `${height}`);
    rect.setAttribute("fill", applyDarkModeFilter(getPaper(paper), isDark));
    svg.appendChild(rect);
  }

  renderSceneToSvg(elements, elementsMap, rough.svg(svg), svg, files, {
    offsetX,
    offsetY,
    isExporting: true,
    exportWithDarkMode: isDark,
    renderEmbeddables: false,
    // shortcut: frame names aren't drawn (the website adds them as texts)
    frameRendering: { enabled: true, clip: true, name: false, outline: true },
    canvasBackgroundColor: getPaper(paper),
    embedsValidationStatus: new Map(),
    reuseImages: true,
    theme: isDark ? THEME.DARK : THEME.LIGHT,
  });
  // shortcut: the fonts aren't put into the SVG (the website does it with a
  // worker that Android lacks); viewers use their own
  return svg.outerHTML.replace(/&nbsp;/g, "&#160;");
};
