// S12: switch the selected shapes between rectangle, diamond and ellipse, or
// lines and arrows between line and arrow, as the website's shape switch
// (components/ConvertElementTypePopup). Arrow types (sharp, curved, elbow)
// are R02.
import { ROUNDNESS } from "@excalidraw/common";
import {
  bumpVersion,
  getBoundTextElement,
  hasBoundTextElement,
  isArrowBoundToElement,
  isArrowElement,
  isBindableElement,
  isElbowArrow,
  isLinearElement,
  isUsingAdaptiveRadius,
  newArrowElement,
  newElement,
  newLinearElement,
  reanchorBindingsToOutline,
  redrawTextBoundingBox,
  Scene,
  updateBindings,
} from "@excalidraw/element";

import type { Zoom } from "@excalidraw/common";
import type {
  ExcalidrawLinearElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

/** in the website's order */
export const SHAPE_TYPES = ["rectangle", "diamond", "ellipse"] as const;
export const LINE_TYPES = ["line", "arrow"] as const;

export type SwitchType = typeof SHAPE_TYPES[number] | typeof LINE_TYPES[number];

const isShape = (element: NonDeletedExcalidrawElement) =>
  (SHAPE_TYPES as readonly string[]).includes(element.type);

/** as the website: an arrow bound to shapes or with a label stays an arrow */
const isSwitchableLine = (element: NonDeletedExcalidrawElement) =>
  isLinearElement(element) &&
  !isElbowArrow(element) &&
  (!isArrowElement(element) ||
    (!isArrowBoundToElement(element) && !hasBoundTextElement(element)));

/** The types the selection can switch to (shapes first, as on the
 * website), or null if it can't. */
export const getSwitchTypes = (
  selected: readonly NonDeletedExcalidrawElement[],
) =>
  selected.some(isShape)
    ? SHAPE_TYPES
    : selected.some(isSwitchableLine)
    ? LINE_TYPES
    : null;

/** the type of all the switchable elements, if they have one */
export const getSwitchedType = (
  selected: readonly NonDeletedExcalidrawElement[],
): SwitchType | null => {
  const types = getSwitchTypes(selected);
  const switchable = selected.filter(
    types === SHAPE_TYPES ? isShape : isSwitchableLine,
  );
  const type = switchable[0]?.type;
  return switchable.every((element) => element.type === type)
    ? (type as SwitchType)
    : null;
};

const switchElement = (
  element: NonDeletedExcalidrawElement,
  type: SwitchType,
): NonDeletedExcalidrawElement => {
  if (type === "line" || type === "arrow") {
    const line = element as ExcalidrawLinearElement;
    return bumpVersion(
      type === "line"
        ? newLinearElement({ ...line, type: "line" })
        : newArrowElement({
            ...line,
            type: "arrow",
            elbowed: false,
            // the website's default arrowheads
            startArrowhead: null,
            endArrowhead: "arrow",
          }),
    );
  }
  // (what the app doesn't know of the element is kept)
  const { arc: _arc, ...rest } = element as typeof element & { arc?: unknown };
  return bumpVersion({
    ...rest,
    ...newElement({
      ...element,
      type,
      roundness: element.roundness && {
        type: isUsingAdaptiveRadius(type)
          ? ROUNDNESS.ADAPTIVE_RADIUS
          : ROUNDNESS.PROPORTIONAL_RADIUS,
      },
    }),
  } as NonDeletedExcalidrawElement);
};

/**
 * Copies of the elements changed by switching the selection to this type:
 * the arrows bound to switched shapes move to their new outline and labels
 * are laid out again, as on the website. The elements are never changed.
 */
export const switchShapes = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
  type: SwitchType,
  zoom: number,
): NonDeletedExcalidrawElement[] => {
  const isShapeType = (SHAPE_TYPES as readonly string[]).includes(type);
  const isSwitched = (element: NonDeletedExcalidrawElement) =>
    selectedIds.has(element.id) &&
    element.type !== type &&
    (isShapeType ? isShape(element) : isSwitchableLine(element));
  const switched = new Set<string>();
  const copies = elements.map((element) => {
    if (!isSwitched(element)) {
      return { ...element };
    }
    switched.add(element.id);
    return switchElement(element, type);
  });
  const scene = new Scene(copies, { skipValidation: true });
  for (const id of switched) {
    const element = scene.getElement(id) as NonDeletedExcalidrawElement;
    if (isBindableElement(element)) {
      reanchorBindingsToOutline(element, scene, { value: zoom } as Zoom);
      updateBindings(element, scene, {
        gridModeEnabled: false,
        gridSize: 20,
        isBindingEnabled: true,
        isMidpointSnappingEnabled: true,
        selectedLinearElement: null,
        zoom: { value: zoom } as Zoom,
      });
    }
    const label = getBoundTextElement(
      element,
      scene.getNonDeletedElementsMap(),
    );
    if (label) {
      redrawTextBoundingBox(label, element, scene);
    }
  }
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  return scene
    .getNonDeletedElements()
    .filter(
      ({ id, version }) => switched.has(id) || version !== versions.get(id),
    ) as NonDeletedExcalidrawElement[];
};
