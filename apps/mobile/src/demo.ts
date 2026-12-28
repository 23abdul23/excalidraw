import { COLOR_PALETTE, FONT_FAMILY, ROUNDNESS } from "@excalidraw/common";
import {
  convertToExcalidrawElements,
  newArrowElement,
  newElement,
  newLinearElement,
  syncInvalidIndices,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import { strokeToElement } from "./strokes";

import type {
  Arrowhead,
  ExcalidrawElement,
  FillStyle,
  StrokeStyle,
} from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";
import type { NoteSession } from "./storage/notes";

/**
 * Scenes that the links `excalli://demo/<name>` open, for screenshots on the
 * emulator. They are never saved.
 */
export type DemoName = "gallery" | "blank";

export const getDemoName = (url?: string | null): DemoName | null => {
  const match = url && /^excalli:\/\/demo\/(gallery|blank)\/?$/.exec(url);
  return match ? (match[1] as DemoName) : null;
};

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

  // the same look in every screenshot
  return syncInvalidIndices(
    elements.map((element, i) => ({ ...element, seed: i + 1 })),
  );
};

/** A note that is never saved. */
export const openDemo = (
  name: DemoName,
): Pick<NoteSession, "elements" | "save"> => ({
  elements: name === "gallery" ? makeGallery() : [],
  save: async () => [],
});
