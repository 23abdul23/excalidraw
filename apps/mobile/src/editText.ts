// X01: edit a text, or the label of a shape or arrow, where it is, as the
// website's text editor (textWysiwyg) does.
import {
  getBoundTextElement,
  getBoundTextMaxWidth,
  getContainerCoords,
  getContainerElement,
  isArrowElement,
  isTextElement,
  redrawTextBoundingBox,
  Scene,
} from "@excalidraw/element";

import type {
  ElementsMap,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

/** The text to edit for a double tap on this element: itself, or its label;
 * null if it has none. */
export const getTextToEdit = (
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
): ExcalidrawTextElement | null =>
  isTextElement(element) ? element : getBoundTextElement(element, elementsMap);

/** Where the text field goes (page units): the top left of the text, as wide
 * as it may wrap (none for text that grows with what is typed). */
export const getEditBox = (
  text: ExcalidrawTextElement,
  elementsMap: ElementsMap,
): { x: number; y: number; width?: number } => {
  const container = getContainerElement(text, elementsMap);
  if (container && !isArrowElement(container)) {
    return {
      x: getContainerCoords(container).x,
      y: text.y,
      width: getBoundTextMaxWidth(container, text),
    };
  }
  return {
    x: text.x,
    y: text.y,
    width: text.autoResize && !container ? undefined : text.width,
  };
};

/**
 * Copies of the elements changed by giving a text this text: it wraps and
 * is sized again (its shape grows to fit, a sticky note too), as on the
 * website. Nothing if the text is the same; for only spaces, the caller
 * deletes it, as the website does.
 */
export const editText = (
  elements: readonly NonDeletedExcalidrawElement[],
  textId: string,
  typed: string,
): NonDeletedExcalidrawElement[] => {
  const old = elements.find(({ id }) => id === textId);
  if (!old || !isTextElement(old) || old.originalText === typed) {
    return [];
  }
  // (the shown elements are kept for what they show)
  const copies = elements.map((element) => ({ ...element }));
  const scene = new Scene(copies, { skipValidation: true });
  const text = scene.getElement(textId) as ExcalidrawTextElement;
  scene.mutateElement(text, { text: typed, originalText: typed });
  redrawTextBoundingBox(
    text,
    getContainerElement(text, scene.getNonDeletedElementsMap()),
    scene,
  );
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  return scene
    .getNonDeletedElements()
    .filter(
      ({ id, version }) => version !== versions.get(id),
    ) as NonDeletedExcalidrawElement[];
};
