// O06: flip, as the website's "Flip horizontal" and "Flip vertical" do
// (its actionFlip.ts, which lives in the UI package, followed here).
import {
  bindOrUnbindBindingElements,
  deepCopyElement,
  getCommonBoundingBox,
  isArrowElement,
  isElbowArrow,
  isEllipseArcLabel,
  resizeMultipleElements,
  updateElbowArrowRoute,
  updateFrameMembershipOfSelectedElements,
} from "@excalidraw/element";

import { change } from "./transform";

import type { Zoom } from "@excalidraw/common";
import type {
  ExcalidrawArrowElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

/**
 * The selection flipped around its centre, with labels and what is in its
 * frames; bound arrows follow. Arrows that are all bound swap their heads.
 */
export const flipSelected = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
  direction: "horizontal" | "vertical",
  zoom: number,
) =>
  change(elements, selectedIds, (scene) => {
    const selectedElementIds = Object.fromEntries(
      [...selectedIds].map((id) => [id, true as const]),
    );
    const selected = scene.getSelectedElements({
      selectedElementIds,
      includeBoundTextElement: true,
      includeElementsInFrames: true,
    });
    const map = scene.getNonDeletedElementsMap();
    if (
      selected.every(
        (element) =>
          isArrowElement(element) &&
          (element.startBinding || element.endBinding),
      )
    ) {
      for (const element of selected as ExcalidrawArrowElement[]) {
        scene.mutateElement(element, {
          startArrowhead: element.endArrowhead,
          endArrowhead: element.startArrowhead,
        });
        if (isElbowArrow(element)) {
          scene.mutateElement(element, updateElbowArrowRoute(element, map));
        }
      }
      return;
    }
    // (wedges' labels are outside their ellipses: not a part of what flips)
    const getBox = () =>
      getCommonBoundingBox(
        selected.filter((element) => !isEllipseArcLabel(element, map)),
      );
    const { midX, midY } = getBox();
    resizeMultipleElements(
      selected,
      map,
      "nw",
      scene,
      new Map(
        [...map.values()].map((element) => [
          element.id,
          deepCopyElement(element),
        ]),
      ),
      {
        flipByX: direction === "horizontal",
        flipByY: direction === "vertical",
        shouldResizeFromCenter: true,
        shouldMaintainAspectRatio: true,
      },
    );
    bindOrUnbindBindingElements(selected.filter(isArrowElement), scene, {
      bindMode: "orbit",
      gridModeEnabled: false,
      gridSize: 20,
      isBindingEnabled: true,
      isMidpointSnappingEnabled: true,
      selectedLinearElement: null,
      zoom: { value: zoom } as Zoom,
    });
    // back to where it was, as arrows bump against the box's edges (elbow
    // arrows last, as their route follows the rest)
    const { midX: newX, midY: newY } = getBox();
    for (const element of [
      ...selected.filter((each) => !isElbowArrow(each)),
      ...selected.filter(isElbowArrow),
    ]) {
      scene.mutateElement(element, {
        x: element.x + midX - newX,
        y: element.y + midY - newY,
      });
    }
    updateFrameMembershipOfSelectedElements(
      scene.getNonDeletedElements(),
      {
        selectedElementIds,
        editingGroupId: null,
        selectedElementsAreBeingDragged: false,
        frameToHighlight: null,
      },
      { scene },
    );
  });
