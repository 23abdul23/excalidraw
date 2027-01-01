import {
  COLOR_PALETTE,
  FONT_FAMILY,
  MIME_TYPES,
  ROUNDNESS,
  THEME,
} from "@excalidraw/common";
import {
  convertToExcalidrawElements,
  newArrowElement,
  newElement,
  newEmbeddableElement,
  newImageElement,
  newStickyNoteElement,
  newLinearElement,
  syncInvalidIndices,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type {
  Arrowhead,
  ExcalidrawElement,
  FileId,
  FillStyle,
  StrokeStyle,
  Theme,
} from "@excalidraw/element/types";

import type { LocalPoint } from "@excalidraw/math";

import { strokeToElement } from "./strokes";

import { frameToElement } from "./frames";
import { mermaidToElements } from "./mermaid";

import type { NoteSession, StoredFile } from "./storage/notes";

/**
 * Scenes that the links `excalli://demo/<name>` open, for screenshots on the
 * emulator. They are never saved.
 */
export type Demo = {
  name: "gallery" | "blank" | "mermaid";
  /** only this part of the gallery, moved to the top */
  part: number | null;
  /** instead of the system's */
  theme: Theme | null;
  /** to start with, instead of the pen */
  tool: "select" | null;
};

/**
 * `excalli://demo/gallery` or `excalli://demo/blank`, with the options
 * `part=1` (of the gallery, to fit on a screen), `theme=dark` or `light`
 * and `tool=select`: `excalli://demo/gallery?part=2&theme=dark`
 */
export const getDemo = (url?: string | null): Demo | null => {
  const match =
    url &&
    /^excalli:\/\/demo\/(gallery|blank|mermaid)\/?(?:\?(.*))?$/.exec(url);
  if (!match) {
    return null;
  }
  const options = new Map(
    (match[2] ?? "").split("&").map((option) => {
      const [key, value = ""] = option.split("=");
      return [key, value];
    }),
  );
  const part = Number(options.get("part"));
  const theme = options.get("theme");
  return {
    name: match[1] as Demo["name"],
    part: part > 0 ? part : null,
    theme: theme === THEME.DARK || theme === THEME.LIGHT ? theme : null,
    tool: options.get("tool") === "select" ? "select" : null,
  };
};

/** where the parts of the gallery begin, from the top */
const PARTS = [0, 740, 1300];

/** a small picture, made with Skia: sky, sun, hills and a red frame */
const PICTURE_ID = "demo-picture" as FileId;
const PICTURE = Uint8Array.from(
  atob(
    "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",
  ),
  (char) => char.charCodeAt(0),
);

const FILLS: FillStyle[] = ["hachure", "cross-hatch", "solid", "zigzag"];
const STROKES: StrokeStyle[] = ["solid", "dashed", "dotted"];
const HEADS: Arrowhead[] = [
  "arrow",
  "bar",
  "circle",
  "circle_outline",
  "triangle",
  "triangle_outline",
  "diamond",
  "diamond_outline",
  "cardinality_one",
  "cardinality_many",
  "cardinality_one_or_many",
  "cardinality_exactly_one",
  "cardinality_zero_or_one",
  "cardinality_zero_or_many",
];

const line = (...points: [number, number][]) =>
  points.map(([x, y]) => pointFrom<LocalPoint>(x, y));

/** Every element type and style that the app draws so far. */
export const makeGallery = (): ExcalidrawElement[] => {
  const { blue, red, green, yellow, violet } = COLOR_PALETTE;
  const fills = [blue[1], red[1], green[1], yellow[1]];
  const elements: ExcalidrawElement[] = [];

  // shapes in each fill style
  (["rectangle", "diamond", "ellipse"] as const).forEach((type, row) =>
    FILLS.forEach((fillStyle, column) =>
      elements.push(
        newElement({
          type,
          x: 30 + 240 * column,
          y: 30 + 120 * row,
          width: 180,
          height: 90,
          backgroundColor: fills[column],
          fillStyle,
        }),
      ),
    ),
  );
  // stroke styles, sloppiness
  STROKES.forEach((strokeStyle, i) =>
    elements.push(
      newElement({
        type: "rectangle",
        x: 30 + 160 * i,
        y: 400,
        width: 130,
        height: 70,
        strokeStyle,
        strokeWidth: 2,
      }),
    ),
  );
  [0, 1, 2].forEach((roughness, i) =>
    elements.push(
      newElement({
        type: "ellipse",
        x: 520 + 160 * i,
        y: 400,
        width: 130,
        height: 70,
        roughness,
      }),
    ),
  );
  // edges, opacity, angle, width
  elements.push(
    newElement({
      type: "rectangle",
      x: 30,
      y: 510,
      width: 180,
      height: 90,
      roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
      backgroundColor: violet[1],
      fillStyle: "solid",
    }),
    newElement({
      type: "rectangle",
      x: 270,
      y: 510,
      width: 180,
      height: 90,
      opacity: 40,
      backgroundColor: violet[4],
      fillStyle: "solid",
    }),
    newElement({
      type: "diamond",
      x: 510,
      y: 510,
      width: 180,
      height: 90,
      angle: (Math.PI / 6) as ExcalidrawElement["angle"],
    }),
    newElement({
      type: "ellipse",
      x: 750,
      y: 510,
      width: 180,
      height: 90,
      strokeWidth: 4,
      strokeColor: red[4],
    }),
  );
  // lines: straight, curved, closed and filled
  elements.push(
    newLinearElement({
      type: "line",
      x: 30,
      y: 650,
      points: line([0, 0], [80, 60], [180, 0]),
    }),
    {
      ...newLinearElement({
        type: "line",
        x: 270,
        y: 650,
        points: line([0, 0], [80, 60], [180, 0]),
      }),
      roundness: { type: ROUNDNESS.PROPORTIONAL_RADIUS },
    },
    newLinearElement({
      type: "line",
      x: 510,
      y: 640,
      points: line([0, 0], [180, 0], [140, 80], [40, 80], [0, 0]),
      polygon: true,
      backgroundColor: green[1],
      fillStyle: "solid",
    }),
  );
  // arrows with every head, and a curved one
  HEADS.forEach((head, i) =>
    elements.push(
      newArrowElement({
        type: "arrow",
        x: 30 + 480 * (i % 2),
        y: 770 + 50 * Math.floor(i / 2),
        width: 400,
        height: 0,
        points: line([0, 0], [400, 0]),
        startArrowhead: i % 2 ? null : head,
        endArrowhead: head,
      }),
    ),
  );
  elements.push({
    ...newArrowElement({
      type: "arrow",
      x: 30,
      y: 1150,
      points: line([0, 0], [200, 80], [400, 0]),
      endArrowhead: "arrow",
    }),
    roundness: { type: ROUNDNESS.PROPORTIONAL_RADIUS },
  });
  // pen strokes, with and without pressure
  const wave = (y: number, pressure: (i: number) => number) =>
    Array.from({ length: 60 }, (_, i) => [
      520 + 7 * i,
      y + 30 * Math.sin(i / 6),
      pressure(i),
    ]).flat();
  elements.push(
    strokeToElement(
      wave(1150, () => 0.5),
      false,
    ),
    strokeToElement(
      wave(1230, (i) => 0.2 + i / 75),
      true,
      { color: blue[4], width: 2 },
    ),
  );

  // text in each font, aligned, and as a label in a shape
  const fonts = [
    "Excalifont",
    "Virgil",
    "Nunito",
    "Lilita One",
    "Comic Shanns",
    "Cascadia",
    "Assistant",
    "Liberation Sans",
  ] as const;
  elements.push(
    ...convertToExcalidrawElements([
      ...fonts.map((font, i) => ({
        type: "text" as const,
        x: 30 + 480 * (i % 2),
        y: 1320 + 50 * Math.floor(i / 2),
        text: `${font}: Hello, Привет, ő`,
        fontFamily: FONT_FAMILY[font],
        fontSize: 24,
      })),
      ...(["left", "center", "right"] as const).map((textAlign, i) => ({
        type: "text" as const,
        x: 30 + 320 * i,
        y: 1540,
        text: `${textAlign}\naligned`,
        textAlign,
        fontSize: 20,
      })),
      {
        type: "rectangle",
        x: 30,
        y: 1640,
        width: 300,
        height: 100,
        backgroundColor: blue[1],
        fillStyle: "solid",
        label: { text: "A label that wraps inside its shape" },
      },
    ]),
  );
  // a picture: whole, cropped with round corners, flipped and turned
  const picture = {
    type: "image" as const,
    fileId: PICTURE_ID,
    status: "saved" as const,
    y: 1640,
    width: 144,
    height: 96,
  };
  elements.push(
    newImageElement({ ...picture, x: 380 }),
    newImageElement({
      ...picture,
      x: 560,
      width: 96,
      roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
      crop: {
        x: 32,
        y: 0,
        width: 64,
        height: 64,
        naturalWidth: 96,
        naturalHeight: 64,
      },
    }),
    newImageElement({
      ...picture,
      x: 700,
      scale: [-1, 1],
      angle: (Math.PI / 12) as ExcalidrawElement["angle"],
    }),
  );
  // a sticky note
  elements.push(
    newStickyNoteElement({
      type: "stickynote",
      x: 860,
      y: 1630,
      width: 120,
      height: 120,
    }),
  );
  // a named frame, cutting off what is in it at its edge
  const frame = frameToElement({ x: 30, y: 1790, width: 400, height: 140 });
  elements.push(
    { ...frame, name: "A frame" },
    newElement({
      type: "ellipse",
      x: 300,
      y: 1820,
      width: 200,
      height: 80,
      backgroundColor: blue[1],
      fillStyle: "solid",
      frameId: frame.id,
    }),
  );
  // a web embed, as the link card the app shows it as
  elements.push(
    newEmbeddableElement({
      type: "embeddable",
      x: 480,
      y: 1790,
      width: 320,
      height: 140,
      strokeColor: "transparent",
      backgroundColor: "transparent",
      roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
      link: "https://excalidraw.com",
    }),
  );

  // the same look in every screenshot
  return syncInvalidIndices(
    elements.map((element, i) => ({ ...element, seed: i + 1 })),
  );
};

/** A note that is never saved. A part of the gallery is moved to the top. */
export const openDemo = (
  { name, part }: Pick<Demo, "name" | "part">,
  /** (the Mermaid demo's, made first) */
  made: ExcalidrawElement[] = [],
): Pick<NoteSession, "elements" | "save" | "getFile" | "saveFile"> => {
  let elements = name === "gallery" ? makeGallery() : made;
  const files = new Map<string, StoredFile>();
  if (part !== null) {
    const top = PARTS[part - 1] ?? Infinity;
    const bottom = PARTS[part] ?? Infinity;
    elements = elements
      .filter(({ y }) => y >= top && y < bottom)
      .map((element) => ({ ...element, y: element.y - top }));
  }
  return {
    elements,
    save: async () => [],
    getFile: async (fileId) =>
      fileId === PICTURE_ID
        ? { mimeType: MIME_TYPES.png, bytes: PICTURE }
        : files.get(fileId) ?? null,
    // (kept while the demo is open)
    saveFile: async (fileId, file) => {
      files.set(fileId, file);
    },
  };
};

/**
 * M01: `excalli://demo/mermaid` converts a flowchart as the app starts and
 * shows it; the result goes to the log ("M01 Hermes"), as the emulator on
 * CI is the only place the converter runs on Hermes.
 */
export const makeMermaidDemo = async (): Promise<ExcalidrawElement[]> => {
  try {
    const { elements } = await mermaidToElements(
      "flowchart TD\n A[Start] --> B{Is it?}\n B -->|Yes| C[OK #9829;]\n B -->|No| D[End]",
    );
    // (for the emulator's log)
    // eslint-disable-next-line no-console
    console.log(
      `M01 Hermes: ok, ${elements.length} elements: ${[
        ...new Set(elements.map(({ type }) => type)),
      ].join(", ")}`,
    );
    return elements;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error("M01 Hermes: failed", error);
    return [];
  }
};
