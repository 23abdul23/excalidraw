// S05-S09: the website's style properties (fill style, stroke width, stroke
// style, sloppiness, edges), for new elements and for the selection.
import {
  FREEDRAW_STROKE_WIDTH,
  getStrokeWidthByKey,
  ROUGHNESS,
  ROUNDNESS,
  STROKE_WIDTH_KEYS,
} from "@excalidraw/common";
import {
  canChangeRoundness,
  hasFillStyle,
  hasRoughness,
  hasStrokeStyle,
  hasStrokeWidth,
  isElbowArrow,
  isUsingAdaptiveRadius,
  newElementWith,
} from "@excalidraw/element";

import type { StrokeWidthKey } from "@excalidraw/common";
import type {
  ElementsMap,
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import { withLabels } from "./selection";

type Type = ExcalidrawElement["type"];
type Value = string | number;

export type Property = {
  key:
    | "fillStyle"
    | "strokeWidth"
    | "strokeStyle"
    | "roughness"
    | "roundness"
    | "opacity";
  label: string;
  /** the choices; none for a slider from 0 to 100 */
  options: readonly { value: Value; label: string }[];
  /** the labels of shapes change with them */
  hasLabels?: boolean;
  /** whether an element of the type has it */
  applies: (type: Type) => boolean;
  /** the option an element has; null if none fits */
  get: (element: ExcalidrawElement) => Value | null;
  /** what to change of an element for the option */
  set: (element: ExcalidrawElement, value: Value) => Partial<ExcalidrawElement>;
};

/** the website's options, in its order, with its labels */
export const PROPERTIES: readonly Property[] = [
  {
    key: "fillStyle",
    label: "Fill",
    options: [
      { value: "hachure", label: "Hachure" },
      { value: "cross-hatch", label: "Cross-hatch" },
      { value: "solid", label: "Solid" },
    ],
    applies: hasFillStyle,
    // (zigzag shows as hachure, as on the website)
    get: ({ fillStyle }) => (fillStyle === "zigzag" ? "hachure" : fillStyle),
    set: (_, value) => ({ fillStyle: value as ExcalidrawElement["fillStyle"] }),
  },
  {
    key: "strokeWidth",
    label: "Stroke width",
    options: [
      { value: "thin", label: "Thin" },
      { value: "medium", label: "Bold" },
      { value: "bold", label: "Extra bold" },
    ],
    applies: hasStrokeWidth,
    get: ({ type, strokeWidth }) =>
      STROKE_WIDTH_KEYS.find(
        (key) => getStrokeWidthByKey(type, key) === strokeWidth,
      ) ?? null,
    set: ({ type }, value) => ({
      strokeWidth: getStrokeWidthByKey(type, value as StrokeWidthKey),
    }),
  },
  {
    key: "strokeStyle",
    label: "Stroke style",
    options: [
      { value: "solid", label: "Solid" },
      { value: "dashed", label: "Dashed" },
      { value: "dotted", label: "Dotted" },
    ],
    applies: hasStrokeStyle,
    get: ({ strokeStyle }) => strokeStyle,
    set: (_, value) => ({
      strokeStyle: value as ExcalidrawElement["strokeStyle"],
    }),
  },
  {
    key: "roughness",
    label: "Sloppiness",
    options: [
      { value: ROUGHNESS.architect, label: "Architect" },
      { value: ROUGHNESS.artist, label: "Artist" },
      { value: ROUGHNESS.cartoonist, label: "Cartoonist" },
    ],
    applies: hasRoughness,
    get: ({ roughness }) => roughness,
    set: (_, value) => ({ roughness: value as number }),
  },
  {
    key: "roundness",
    label: "Edges",
    options: [
      { value: "sharp", label: "Sharp" },
      { value: "round", label: "Round" },
    ],
    applies: canChangeRoundness,
    get: ({ roundness }) => (roundness ? "round" : "sharp"),
    set: ({ type }, value) => ({
      roundness:
        value === "round"
          ? {
              type: isUsingAdaptiveRadius(type)
                ? ROUNDNESS.ADAPTIVE_RADIUS
                : ROUNDNESS.PROPORTIONAL_RADIUS,
            }
          : null,
    }),
  },
  {
    // S10
    key: "opacity",
    label: "Opacity",
    options: [],
    hasLabels: true,
    applies: () => true,
    get: ({ opacity }) => opacity,
    set: (_, value) => ({ opacity: value as number }),
  },
];

const canChange = (property: Property, element: ExcalidrawElement) =>
  property.applies(element.type) &&
  !(property.key === "roundness" && isElbowArrow(element));

/** The option the elements have, of those that have the property: null if
 * they differ, undefined if none has it. */
export const getProperty = (
  elements: readonly ExcalidrawElement[],
  property: Property,
) => {
  const values = new Set(
    elements.flatMap((element) =>
      canChange(property, element) ? [property.get(element)] : [],
    ),
  );
  return values.size === 0
    ? undefined
    : values.size === 1
    ? [...values][0]
    : null;
};

/** Copies of the elements that have the property, with the option, for
 * `NoteEditor.transform` (the website's changeFillStyle and the others). */
export const setProperty = (
  elements: readonly NonDeletedExcalidrawElement[],
  property: Property,
  value: Value,
  elementsMap: ElementsMap,
) =>
  (property.hasLabels
    ? withLabels(elements, (id) => {
        const element = elementsMap.get(id);
        return element && !element.isDeleted
          ? (element as NonDeletedExcalidrawElement)
          : null;
      })
    : elements
  )
    .filter((element) => canChange(property, element))
    .map((element) =>
      newElementWith(
        element,
        property.set(element, value) as Partial<NonDeletedExcalidrawElement>,
      ),
    );

/** the options for new elements; the stroke width is the pen's */
export type ItemStyle = Record<Exclude<Property["key"], "strokeWidth">, Value>;

/** the website's defaults */
export const DEFAULT_ITEM_STYLE: ItemStyle = {
  fillStyle: "solid",
  strokeStyle: "solid",
  roughness: ROUGHNESS.artist,
  roundness: "round",
  opacity: 100,
};

/** the stroke width option of a pen width (the toolbar's widths) */
export const toWidthKey = (penWidth: number): StrokeWidthKey =>
  STROKE_WIDTH_KEYS.find((key) => FREEDRAW_STROKE_WIDTH[key] === penWidth) ??
  "medium";

/** A new element in the tool's style, as the website makes it with its
 * current item style. */
export const withItemStyle = <T extends NonDeletedExcalidrawElement>(
  element: T,
  style: ItemStyle,
  penWidth: number,
): T => {
  const values = { ...style, strokeWidth: toWidthKey(penWidth) };
  let changed = element;
  for (const property of PROPERTIES) {
    if (canChange(property, changed)) {
      changed = {
        ...changed,
        ...property.set(changed, values[property.key]),
      } as T;
    }
  }
  return changed;
};
