// V07: the website's stats panel (components/Stats): position, size, angle
// and font size of the selection, as numbers to change.
import {
  getBaseFontSize,
  getCommonBounds,
  getBaseFontSizeUpdate,
  getBoundTextElement,
  isArrowElement,
  isElbowArrow,
  isFrameLikeElement,
  isTextElement,
  redrawTextBoundingBox,
  resizeSingleElement,
  Scene,
  updateBindings,
  updateBoundTextAngle,
} from "@excalidraw/element";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { Zoom } from "@excalidraw/common";

import { moveSelected } from "./transform";

export type StatKey = "x" | "y" | "width" | "height" | "angle" | "fontSize";

/** the values shown, rounded as on the website; null where not editable */
export type Stats = Record<StatKey, number | null>;

/** the website's limits */
const MIN_SIZE = 1;
const MIN_FONT_SIZE = 4;

const round = (value: number) => Math.round(value * 100) / 100;

/** the text whose size the panel shows: the element, or its label */
const getText = (
  element: NonDeletedExcalidrawElement,
  elementsMap: ElementsMap,
) =>
  isTextElement(element) ? element : getBoundTextElement(element, elementsMap);

/** The stats of one element, or the position and size of several. */
export const getStats = (
  selected: readonly NonDeletedExcalidrawElement[],
  elementsMap: ElementsMap,
): Stats | null => {
  if (!selected.length) {
    return null;
  }
  if (selected.length > 1) {
    const [left, top, right, bottom] = getCommonBounds(selected, elementsMap);
    return {
      x: round(left),
      y: round(top),
      width: round(right - left),
      height: round(bottom - top),
      angle: null,
      fontSize: null,
    };
  }
  const [element] = selected;
  const text = getText(element, elementsMap);
  return {
    x: round(element.x),
    y: round(element.y),
    width: round(element.width),
    height: round(element.height),
    angle:
      isFrameLikeElement(element) || isElbowArrow(element)
        ? null
        : round((element.angle * 180) / Math.PI),
    fontSize: text ? Math.round(getBaseFontSize(text, elementsMap)) : null,
  };
};

/**
 * Copies of the elements changed by setting one stat of the selection, as
 * the website's stats panel does (bound arrows and labels follow); the
 * elements are never changed.
 */
export const setStat = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
  key: StatKey,
  value: number,
  zoom: number,
): NonDeletedExcalidrawElement[] => {
  const selected = elements.filter(({ id }) => selectedIds.has(id));
  const elementsMap = new Map(elements.map((each) => [each.id, each]));
  const stats = getStats(selected, elementsMap);
  const old = stats?.[key];
  if (old === null || old === undefined || !Number.isFinite(value)) {
    return [];
  }
  if (key === "x" || key === "y") {
    return moveSelected(
      elements,
      selectedIds,
      key === "x" ? value - old : 0,
      key === "y" ? value - old : 0,
    );
  }
  // (the shown elements are kept for what they show)
  const copies = elements.map((each) => ({ ...each }));
  const scene = new Scene(copies, { skipValidation: true });
  const element = scene.getElement(
    selected[0].id,
  ) as NonDeletedExcalidrawElement;
  const original = selected[0];
  if (key === "width" || key === "height") {
    const size = Math.max(MIN_SIZE, value);
    resizeSingleElement(
      key === "width" ? size : original.width,
      key === "height" ? size : original.height,
      element,
      original,
      elementsMap,
      scene,
      key === "width" ? "e" : "s",
    );
  } else if (key === "angle") {
    const degrees = ((value % 360) + 360) % 360;
    scene.mutateElement(element, { angle: (degrees * Math.PI) / 180 } as never);
    updateBindings(element, scene, {
      gridModeEnabled: false,
      gridSize: 20,
      isBindingEnabled: true,
      isMidpointSnappingEnabled: true,
      selectedLinearElement: null,
      zoom: { value: zoom } as Zoom,
    });
    const label = getBoundTextElement(
      element,
      scene.getNonDeletedElementsMap(),
    );
    if (label && !isArrowElement(element)) {
      updateBoundTextAngle(element, label, scene);
    }
  } else {
    const text = getText(element, scene.getNonDeletedElementsMap());
    if (text) {
      scene.mutateElement(
        text,
        getBaseFontSizeUpdate(
          text,
          Math.max(Math.round(value), MIN_FONT_SIZE),
          scene.getNonDeletedElementsMap(),
        ),
      );
      redrawTextBoundingBox(text, scene.getContainerElement(text), scene);
    }
  }
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  return copies.filter(({ id, version }) => version !== versions.get(id));
};
