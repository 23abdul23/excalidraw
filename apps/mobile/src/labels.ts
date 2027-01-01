// X06: labels in shapes and on arrows, as the website's actions
// (actions/actionBoundText.tsx): a new label typed in a shape, a text bound
// to a shape or freed from it, a text wrapped in a new rectangle. All on
// copies of the shown elements.
import {
  BOUND_TEXT_PADDING,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getLineHeight,
  ROUNDNESS,
  TEXT_ALIGN,
  VERTICAL_ALIGN,
  arrayToMap,
  isTransparent,
} from "@excalidraw/common";
import {
  computeBoundTextPosition,
  getBoundTextMaxWidth,
  getContainerCoords,
  getElementAbsoluteCoords,
  computeContainerDimensionForBoundText,
  DEFAULT_BOUND_TEXT_LABEL_POSITION,
  getBoundTextElement,
  getOriginalContainerHeightFromCache,
  isArrowElement,
  isBoundToContainer,
  isStickyNoteElement,
  isTextBindableContainer,
  isTextElement,
  newElement,
  newTextElement,
  normalizeStickyNoteFontSize,
  redrawTextBoundingBox,
  resetOriginalContainerCache,
  Scene,
  syncMovedIndices,
  updateOriginalContainerCache,
  updateStickyNoteLayout,
} from "@excalidraw/element";

import type {
  ExcalidrawElement,
  ExcalidrawLinearElement,
  ExcalidrawTextContainer,
  ExcalidrawTextElement,
  ExcalidrawTextElementWithContainer,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { Radians } from "@excalidraw/math";

type Elements = readonly NonDeletedExcalidrawElement[];

/** what to save in one step: new elements (with their indices) and copies
 * of the changed ones */
export type LabelChange = {
  added: NonDeletedExcalidrawElement[];
  changed: NonDeletedExcalidrawElement[];
};

/** The shape or arrow that can take a new label: one without one. */
export const canTakeLabel = (
  element: NonDeletedExcalidrawElement,
  elements: Elements,
) =>
  isTextBindableContainer(element) &&
  !getBoundTextElement(element, arrayToMap(elements));

/** Where the field for a new label goes (page units): its top left, as wide
 * as the label wraps, its line in the middle of the shape or arrow. */
export const getLabelBox = (container: NonDeletedExcalidrawElement) => {
  const [x1, y1, x2, y2] = getElementAbsoluteCoords(container, new Map());
  const width = getBoundTextMaxWidth(container, null);
  const line = DEFAULT_FONT_SIZE * getLineHeight(DEFAULT_FONT_FAMILY);
  return {
    x: isArrowElement(container)
      ? (x1 + x2) / 2 - width / 2
      : getContainerCoords(container).x,
    y: (y1 + y2) / 2 - line / 2,
    width,
  };
};

/** a scene of copies, and what of it changed or is new at the end */
export const onCopies = (
  elements: Elements,
  change: (scene: Scene, ordered: NonDeletedExcalidrawElement[]) => void,
): LabelChange => {
  // (the shown elements are kept for what they show)
  const ordered = elements.map((element) => ({ ...element }));
  const scene = new Scene(ordered, { skipValidation: true });
  change(scene, ordered);
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  const all = ordered.map(
    ({ id }) => scene.getElement(id) as NonDeletedExcalidrawElement,
  );
  return {
    added: all.filter(({ id }) => !versions.has(id)),
    changed: all.filter(
      ({ id, version }) => versions.has(id) && version !== versions.get(id),
    ),
  };
};

/** (moves the text to just above its shape, or the shape to just below it,
 * with new indices for the moved one) */
const placeTogether = (
  ordered: NonDeletedExcalidrawElement[],
  moved: NonDeletedExcalidrawElement,
  next: NonDeletedExcalidrawElement,
  isAbove: boolean,
) => {
  ordered.splice(ordered.indexOf(moved), 1);
  ordered.splice(ordered.indexOf(next) + (isAbove ? 1 : 0), 0, moved);
  syncMovedIndices(ordered, arrayToMap([moved]));
};

/** a note and its label share one ink, as on the website */
const getStickyNoteInk = (
  text: ExcalidrawTextElement,
  container: ExcalidrawElement,
) =>
  isStickyNoteElement(container)
    ? isTransparent(text.strokeColor)
      ? container.strokeColor
      : text.strokeColor
    : null;

const bind = (
  scene: Scene,
  ordered: NonDeletedExcalidrawElement[],
  text: ExcalidrawTextElement,
  container: ExcalidrawTextContainer,
) => {
  const ink = getStickyNoteInk(text, container);
  scene.mutateElement(text, {
    containerId: container.id,
    verticalAlign: VERTICAL_ALIGN.MIDDLE,
    textAlign: TEXT_ALIGN.CENTER,
    autoResize: true,
    angle: (isArrowElement(container) ? 0 : container.angle) as Radians,
    labelPosition: isArrowElement(container)
      ? DEFAULT_BOUND_TEXT_LABEL_POSITION
      : null,
    ...(ink
      ? {
          baseFontSize: normalizeStickyNoteFontSize(
            text.baseFontSize ?? text.fontSize,
          ),
          strokeColor: ink,
        }
      : null),
  });
  scene.mutateElement(container, {
    boundElements: (container.boundElements || []).concat({
      type: "text",
      id: text.id,
    }),
    ...(ink ? { strokeColor: ink } : null),
  });
  const height = container.height;
  redrawTextBoundingBox(text, container, scene);
  // (for its height to come back when the text is freed)
  updateOriginalContainerCache(container.id, height);
  placeTogether(
    ordered,
    text as NonDeletedExcalidrawElement,
    container as NonDeletedExcalidrawElement,
    true,
  );
};

/** A new label typed in a shape or on an arrow, in the website's default
 * text style and the shape's colour. */
export const addLabel = (
  elements: Elements,
  containerId: string,
  typed: string,
): LabelChange =>
  onCopies(elements, (scene, ordered) => {
    const container = scene.getElement(containerId) as ExcalidrawTextContainer;
    const text = newTextElement({
      text: typed,
      x: container.x,
      y: container.y,
      fontSize: DEFAULT_FONT_SIZE,
      fontFamily: DEFAULT_FONT_FAMILY,
      strokeColor: container.strokeColor,
      groupIds: container.groupIds,
      frameId: container.frameId,
    });
    ordered.push(text);
    scene.insertElement(text);
    bind(scene, ordered, text, container);
  });

/** The text and the shape without a label to bind it to, if the selection
 * is those two. */
export const getTextToBind = (selected: Elements, elements: Elements) => {
  if (selected.length !== 2) {
    return null;
  }
  const text = selected.find(
    (element) => isTextElement(element) && !isBoundToContainer(element),
  );
  const container = selected.find((element) => canTakeLabel(element, elements));
  return text && container ? { text, container } : null;
};

/** Binds the text to the shape, as its label. */
export const bindText = (
  elements: Elements,
  textId: string,
  containerId: string,
): LabelChange =>
  onCopies(elements, (scene, ordered) =>
    bind(
      scene,
      ordered,
      scene.getElement(textId) as ExcalidrawTextElement,
      scene.getElement(containerId) as ExcalidrawTextContainer,
    ),
  );

/** Frees the labels of these elements, as they look, the shapes going back
 * to the height they had without them. */
export const unbindText = (elements: Elements, ids: ReadonlySet<string>) =>
  onCopies(elements, (scene) => {
    for (const id of ids) {
      const container = scene.getElement(id);
      const text =
        container &&
        getBoundTextElement(container, scene.getNonDeletedElementsMap());
      if (!container || !text) {
        continue;
      }
      const height = getOriginalContainerHeightFromCache(container.id);
      resetOriginalContainerCache(container.id);
      const { x, y } = computeBoundTextPosition(
        container,
        text as ExcalidrawTextElementWithContainer,
        scene.getNonDeletedElementsMap(),
      );
      scene.mutateElement(text as ExcalidrawTextElement, {
        containerId: null,
        autoResize: false,
        baseFontSize: null,
        x,
        y,
        labelPosition: null,
      });
      scene.mutateElement(container, {
        boundElements: container.boundElements?.filter(
          (each) => each.id !== text.id,
        ),
      });
      if (isStickyNoteElement(container)) {
        updateStickyNoteLayout(container, scene);
      } else if (height) {
        scene.mutateElement(container, { height });
      }
    }
  });

/** whether one of these has a label to free */
export const hasLabel = (selected: Elements, elements: Elements) =>
  selected.some((element) =>
    getBoundTextElement(element, arrayToMap(elements)),
  );

/** the free texts of the selection, to wrap in rectangles */
export const getTextsToWrap = (selected: Elements, elements: Elements) =>
  getTextToBind(selected, elements)
    ? []
    : selected.filter(
        (
          element,
        ): element is NonDeletedExcalidrawElement & ExcalidrawTextElement =>
          isTextElement(element) && !isBoundToContainer(element),
      );

/** Wraps each text in a new rectangle (the website's default, round, in the
 * text's colour) of which it is the label; arrows bound to the text are then
 * bound to the rectangle. */
export const wrapInContainers = (
  elements: Elements,
  textIds: readonly string[],
): LabelChange =>
  onCopies(elements, (scene, ordered) => {
    for (const textId of textIds) {
      const text = scene.getElement(textId) as ExcalidrawTextElement;
      const container = newElement({
        type: "rectangle",
        boundElements: [
          ...(text.boundElements || []),
          { id: text.id, type: "text" },
        ],
        angle: text.angle,
        strokeColor: text.strokeColor,
        roundness: { type: ROUNDNESS.ADAPTIVE_RADIUS },
        x: text.x - BOUND_TEXT_PADDING,
        y: text.y - BOUND_TEXT_PADDING,
        width: computeContainerDimensionForBoundText(text.width, "rectangle"),
        height: computeContainerDimensionForBoundText(text.height, "rectangle"),
        groupIds: text.groupIds,
        frameId: text.frameId,
      });
      for (const { id, type } of text.boundElements ?? []) {
        const arrow = scene.getElement(id) as ExcalidrawLinearElement | null;
        if (type !== "arrow" || !arrow) {
          continue;
        }
        const rebind = <T extends { elementId: string } | null>(binding: T) =>
          binding?.elementId === text.id
            ? { ...binding, elementId: container.id }
            : binding;
        scene.mutateElement(arrow, {
          startBinding: rebind(arrow.startBinding),
          endBinding: rebind(arrow.endBinding),
        });
      }
      ordered.push(container);
      scene.insertElement(container);
      scene.mutateElement(text, {
        containerId: container.id,
        verticalAlign: VERTICAL_ALIGN.MIDDLE,
        boundElements: null,
        textAlign: TEXT_ALIGN.CENTER,
        autoResize: true,
      });
      redrawTextBoundingBox(text, container, scene);
      placeTogether(
        ordered,
        container as NonDeletedExcalidrawElement,
        text as NonDeletedExcalidrawElement,
        false,
      );
    }
  });
