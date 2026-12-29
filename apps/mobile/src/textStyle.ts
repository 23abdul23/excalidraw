// X02-X05: the website's text properties (font family, font size, text align,
// vertical align) for the selected texts and the labels of selected shapes.
import {
  FONT_FAMILY,
  FONT_SIZES,
  getLineHeight,
  isCustomFontFamily,
  parseProviderFontFamily,
} from "@excalidraw/common";
import {
  getBaseFontSize,
  getBaseFontSizeUpdate,
  getBoundTextElement,
  getTextFromElements,
  isBoundToContainer,
  isTextElement,
  redrawTextBoundingBox,
  Scene,
} from "@excalidraw/element";

import type { FontFamily } from "@excalidraw/common";
import type {
  ElementsMap,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

/** the fonts the app has (assets/fonts), newest first as on the website */
export const FONTS: readonly { value: number; label: string }[] = [
  { value: FONT_FAMILY.Excalifont, label: "Excalifont" },
  { value: FONT_FAMILY.Nunito, label: "Nunito" },
  { value: FONT_FAMILY["Comic Shanns"], label: "Comic Shanns" },
  { value: FONT_FAMILY["Lilita One"], label: "Lilita One" },
  { value: FONT_FAMILY.Virgil, label: "Virgil" },
  { value: FONT_FAMILY.Cascadia, label: "Cascadia" },
];

/** the website's sizes */
export const FONT_SIZE_OPTIONS = [
  { value: FONT_SIZES.sm, label: "Small" },
  { value: FONT_SIZES.md, label: "Medium" },
  { value: FONT_SIZES.lg, label: "Large" },
  { value: FONT_SIZES.xl, label: "Very large" },
] as const;

export const TEXT_ALIGN_OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
] as const;

export const VERTICAL_ALIGN_OPTIONS = [
  { value: "top", label: "Top" },
  { value: "middle", label: "Middle" },
  { value: "bottom", label: "Bottom" },
] as const;

/** the website's step of "bigger" and "smaller" */
const FONT_SIZE_STEP = 0.1;
const MIN_FONT_SIZE = 4;

/** A font's name: a Google font's own (X03), kept though drawn with Nunito. */
export const getFontName = (fontFamily: FontFamily) =>
  isCustomFontFamily(fontFamily)
    ? parseProviderFontFamily(fontFamily)?.familyName ?? fontFamily
    : FONTS.find(({ value }) => value === fontFamily)?.label ??
      Object.entries(FONT_FAMILY).find(([, id]) => id === fontFamily)?.[0] ??
      String(fontFamily);

/** the selected texts, and the labels of the selected shapes and arrows */
const getTexts = (
  selected: readonly NonDeletedExcalidrawElement[],
  elementsMap: ElementsMap,
) => {
  const texts = new Map<string, ExcalidrawTextElement>();
  for (const element of selected) {
    const text = isTextElement(element)
      ? element
      : getBoundTextElement(element, elementsMap);
    if (text) {
      texts.set(text.id, text);
    }
  }
  return [...texts.values()];
};

/** X10: the selected texts and labels as the website copies them */
export const getCopiedText = (
  selected: readonly NonDeletedExcalidrawElement[],
  elementsMap: ElementsMap,
) => getTextFromElements(getTexts(selected, elementsMap));

export type TextStyle = {
  fontFamily: FontFamily | null;
  fontSize: number | null;
  textAlign: ExcalidrawTextElement["textAlign"] | null;
  /** undefined if no label is selected (only labels have one) */
  verticalAlign: ExcalidrawTextElement["verticalAlign"] | null | undefined;
};

const common = <T>(values: T[]) =>
  values.every((value) => value === values[0]) ? values[0] : null;

/** What the selected texts have: null where they differ; null if none. */
export const getTextStyle = (
  selected: readonly NonDeletedExcalidrawElement[],
  elementsMap: ElementsMap,
): TextStyle | null => {
  const texts = getTexts(selected, elementsMap);
  if (!texts.length) {
    return null;
  }
  const labels = texts.filter(isBoundToContainer);
  return {
    fontFamily: common(texts.map(({ fontFamily }) => fontFamily)),
    fontSize: common(
      texts.map((text) => Math.round(getBaseFontSize(text, elementsMap))),
    ),
    textAlign: common(texts.map(({ textAlign }) => textAlign)),
    verticalAlign: labels.length
      ? common(labels.map(({ verticalAlign }) => verticalAlign))
      : undefined,
  };
};

export type TextChange =
  | { fontFamily: FontFamily }
  | { fontSize: number }
  /** bigger (1) or smaller (-1), each by the website's step */
  | { fontSizeStep: 1 | -1 }
  | { textAlign: ExcalidrawTextElement["textAlign"] }
  | { verticalAlign: ExcalidrawTextElement["verticalAlign"] };

/**
 * Copies of the elements changed by the change of the selected texts, as the
 * website's actions make it: each text is laid out again, which also resizes
 * a label's shape; a free text keeps its middle when its size changes. The
 * elements are never changed.
 */
export const setTextStyle = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
  change: TextChange,
): NonDeletedExcalidrawElement[] => {
  const elementsMap = new Map(elements.map((each) => [each.id, each]));
  const texts = getTexts(
    elements.filter(({ id }) => selectedIds.has(id)),
    elementsMap,
  );
  // (the shown elements are kept for what they show)
  const copies = elements.map((each) => ({ ...each }));
  const scene = new Scene(copies, { skipValidation: true });
  for (const original of texts) {
    const text = scene.getElement(original.id) as ExcalidrawTextElement;
    const map = scene.getNonDeletedElementsMap();
    if ("fontFamily" in change) {
      scene.mutateElement(text, {
        fontFamily: change.fontFamily,
        lineHeight: getLineHeight(change.fontFamily),
      });
    } else if ("fontSize" in change || "fontSizeStep" in change) {
      const base = getBaseFontSize(text, map);
      const size =
        "fontSize" in change
          ? change.fontSize
          : Math.round(
              change.fontSizeStep > 0
                ? base * (1 + FONT_SIZE_STEP)
                : base / (1 + FONT_SIZE_STEP),
            );
      scene.mutateElement(
        text,
        getBaseFontSizeUpdate(text, Math.max(size, MIN_FONT_SIZE), map),
      );
    } else if ("textAlign" in change) {
      scene.mutateElement(text, { textAlign: change.textAlign });
    } else if (isBoundToContainer(text)) {
      scene.mutateElement(text, { verticalAlign: change.verticalAlign });
    } else {
      // (only labels have one)
      continue;
    }
    redrawTextBoundingBox(text, scene.getContainerElement(text), scene);
    // (the website's offsetElementAfterFontResize)
    if (!isBoundToContainer(text) && text.autoResize) {
      scene.mutateElement(text, {
        x:
          original.textAlign === "left"
            ? original.x
            : original.x +
              (original.width - text.width) /
                (original.textAlign === "center" ? 2 : 1),
        y: original.y + (original.height - text.height) / 2,
      });
    }
  }
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  return copies.filter(({ id, version }) => version !== versions.get(id));
};
