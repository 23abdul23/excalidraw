// S11: copy and paste styles, as the website's actionCopyStyles and
// actionPasteStyles (MIT, packages/excalidraw/actions/actionStyles.ts), on
// copies of the shown elements.
import {
  arrayToMap,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  DEFAULT_TEXT_ALIGN,
  getLineHeight,
} from "@excalidraw/common";
import {
  canApplyRoundnessTypeToElement,
  getBaseFontSize,
  getBaseFontSizeUpdate,
  getBoundTextElement,
  getColorUpdate,
  getDefaultRoundnessTypeForElement,
  isArrowElement,
  isElbowArrow,
  isFrameLikeElement,
  isNonDeletedElement,
  isStickyNoteBoundText,
  isStickyNoteElement,
  isTextElement,
  newElementWith,
  normalizeStickyNote,
  redrawTextBoundingBox,
  relayoutStickyNotes,
  Scene,
  syncStickyNoteInk,
  updateBoundElements,
  updateElbowArrowRoute,
} from "@excalidraw/element";

import type {
  ExcalidrawElement,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
  NonDeletedSceneElementsMap,
} from "@excalidraw/element/types";

/** the style copied last: an element and its label, as on the website */
let copied: ExcalidrawElement[] = [];

export const hasCopiedStyles = () => copied.length > 0;

/** Copies the style of the element (and of its label). */
export const copyStyles = (
  element: NonDeletedExcalidrawElement,
  elements: readonly NonDeletedExcalidrawElement[],
) => {
  const label = getBoundTextElement(element, arrayToMap(elements));
  copied = label ? [element, label] : [element];
};

/** for tests */
export const clearCopiedStyles = () => {
  copied = [];
};

/**
 * The elements that change when the copied style is pasted on these (and on
 * their labels), as on the website: labels take the label's style, notes
 * stay notes and grow or shrink to their label, arrows bound to them follow.
 */
export const pasteStyles = (
  selectedIds: ReadonlySet<string>,
  elements: readonly NonDeletedExcalidrawElement[],
): NonDeletedExcalidrawElement[] => {
  const [pastedElement, boundTextElement] = copied;
  if (!pastedElement) {
    return [];
  }
  const originals = arrayToMap(elements);
  const copies = elements.map((element) => ({ ...element }));
  const elementsMap = arrayToMap(copies);
  const scene = new Scene(copies, { skipValidation: true });
  const copiedElementsMap = arrayToMap(copied);
  // with the labels of what is selected
  const ids = new Set(selectedIds);
  for (const id of selectedIds) {
    const element = elementsMap.get(id);
    const label = element && getBoundTextElement(element, elementsMap);
    if (label) {
      ids.add(label.id);
    }
  }
  const restyle = (element: NonDeletedExcalidrawElement) => {
    const from =
      isTextElement(element) && element.containerId
        ? boundTextElement
        : pastedElement;
    if (!from) {
      return element;
    }
    let next: NonDeletedExcalidrawElement = newElementWith(element, {
      backgroundColor: from.backgroundColor,
      strokeWidth: from.strokeWidth,
      strokeColor: from.strokeColor,
      strokeStyle: from.strokeStyle,
      fillStyle: from.fillStyle,
      opacity: from.opacity,
      roughness: from.roughness,
      roundness: from.roundness
        ? canApplyRoundnessTypeToElement(from.roundness.type, element)
          ? from.roundness
          : getDefaultRoundnessTypeForElement(element)
        : null,
    });
    if (isTextElement(next)) {
      const sourceText = from as ExcalidrawTextElement;
      const fontSize =
        (isTextElement(from)
          ? getBaseFontSize(from, copiedElementsMap)
          : sourceText.fontSize) || DEFAULT_FONT_SIZE;
      const fontFamily = sourceText.fontFamily || DEFAULT_FONT_FAMILY;
      const container = next.containerId
        ? elementsMap.get(next.containerId) ?? null
        : null;
      const text = newElementWith(next, {
        ...getBaseFontSizeUpdate(next, fontSize, elementsMap),
        fontFamily,
        textAlign: sourceText.textAlign || DEFAULT_TEXT_ALIGN,
        lineHeight: sourceText.lineHeight || getLineHeight(fontFamily),
      });
      next = text;
      if (isStickyNoteBoundText(text, elementsMap)) {
        // (the copied stroke may be transparent; a note's label never is)
        next = newElementWith(
          text,
          getColorUpdate(text, "strokeColor", text.strokeColor, elementsMap),
        );
      } else {
        redrawTextBoundingBox(text, container, scene);
      }
    }
    if (next.type === "arrow" && isArrowElement(from)) {
      next = newElementWith(next, {
        startArrowhead: from.startArrowhead,
        endArrowhead: from.endArrowhead,
      });
      if (isElbowArrow(next)) {
        next = newElementWith(
          next,
          updateElbowArrowRoute(
            next,
            elementsMap as unknown as NonDeletedSceneElementsMap,
          ),
        );
      }
    }
    if (isFrameLikeElement(element)) {
      next = newElementWith(next, {
        roundness: null,
        backgroundColor: "transparent",
      });
    }
    if (isStickyNoteElement(next)) {
      next = normalizeStickyNote(next);
    }
    return next;
  };
  const next = relayoutStickyNotes(
    syncStickyNoteInk(
      copies.map((element) =>
        ids.has(element.id) ? restyle(element) : element,
      ),
      elementsMap,
    ),
    ids,
    { prevElementsMap: elementsMap },
  );
  // a restyled note may have grown or shrunk: arrows bound to it follow
  const nextScene = new Scene(next, { skipValidation: true });
  for (const element of next) {
    const before = originals.get(element.id);
    if (
      isStickyNoteElement(element) &&
      isNonDeletedElement(element) &&
      before &&
      (before.height !== element.height ||
        before.x !== element.x ||
        before.y !== element.y)
    ) {
      updateBoundElements(element, nextScene);
    }
  }
  return next.filter(
    (element) => element.version !== originals.get(element.id)?.version,
  ) as NonDeletedExcalidrawElement[];
};
