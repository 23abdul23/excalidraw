// S01, S02: the website's colour palettes, and colouring the selection.
import {
  COLOR_PALETTE,
  colorToHex,
  DEFAULT_ELEMENT_BACKGROUND_COLOR_PALETTE,
  DEFAULT_ELEMENT_STROKE_COLOR_PALETTE,
} from "@excalidraw/common";
import {
  getColorUpdate,
  hasBackground,
  hasStrokeColor,
  newElementWith,
} from "@excalidraw/element";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { withLabels } from "./selection";

export type ColorKey = "strokeColor" | "backgroundColor";

/** a column of the palette: a colour's shades, light to dark, or one colour */
export type PaletteColumn = { name: string; colors: readonly string[] };

/**
 * The website's palette for strokes or backgrounds, as columns: one for each
 * colour, with its shades.
 */
export const getPalette = (key: ColorKey): PaletteColumn[] =>
  Object.entries(
    key === "strokeColor"
      ? DEFAULT_ELEMENT_STROKE_COLOR_PALETTE
      : DEFAULT_ELEMENT_BACKGROUND_COLOR_PALETTE,
  ).map(([name, colors]) => ({
    name,
    colors: typeof colors === "string" ? [colors] : colors,
  }));

const hasColor = (type: NonDeletedExcalidrawElement["type"], key: ColorKey) =>
  key === "strokeColor" ? hasStrokeColor(type) : hasBackground(type);

/** The colour of the elements that have one: null if they differ, undefined
 * if none has one. */
export const getColor = (
  elements: readonly NonDeletedExcalidrawElement[],
  key: ColorKey,
) => {
  const colors = new Set(
    elements.flatMap((element) =>
      hasColor(element.type, key) ? [element[key]] : [],
    ),
  );
  return colors.size === 0
    ? undefined
    : colors.size === 1
    ? [...colors][0]
    : null;
};

/**
 * Copies of the elements in the colour, with the labels of shapes for a
 * stroke colour, as the website's "changeStrokeColor" and
 * "changeBackgroundColor" make them (a sticky note keeps its own colours),
 * for `NoteEditor.transform`.
 */
export const setColor = (
  elements: readonly NonDeletedExcalidrawElement[],
  key: ColorKey,
  color: string,
  elementsMap: ElementsMap,
) =>
  (key === "strokeColor"
    ? withLabels(elements, (id) => {
        const element = elementsMap.get(id);
        return element && !element.isDeleted
          ? (element as NonDeletedExcalidrawElement)
          : null;
      })
    : elements
  )
    .filter(({ type }) => hasColor(type, key))
    .map((element) =>
      newElementWith(element, getColorUpdate(element, key, color, elementsMap)),
    );

/**
 * The colour as Android's Color.parseColor reads it (#RRGGBB, or #AARRGGBB
 * with transparency), for the native live ink: it doesn't know most CSS
 * colour names, nor #RRGGBBAA.
 */
export const toAndroidColor = (color: string) => {
  const hex = colorToHex(color) ?? COLOR_PALETTE.black;
  return hex.length === 9 ? `#${hex.slice(7)}${hex.slice(1, 7)}` : hex;
};
