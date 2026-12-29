import { getSizeFromPoints, ROUNDNESS } from "@excalidraw/common";
import {
  bindOrUnbindBindingElement,
  newArrowElement,
  Scene,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type {
  ExcalidrawArrowElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";
import type { Zoom } from "@excalidraw/common";

import type { LineEnd } from "./lines";

/**
 * A new arrow through these points (page units), in the website's default
 * style (round, an arrowhead at the end) in the pen's colour, with its ends
 * bound to the shapes they are on or near, by the website's rules. Gives the
 * arrow and copies of the shapes that now list it, to save in one step.
 */
export const arrowToElement = (
  { points }: LineEnd,
  color: string,
  elements: readonly NonDeletedExcalidrawElement[],
  zoom: number,
  /** R04: an arrowhead at the start too */
  isDoubleArrow = false,
) => {
  const [x, y] = points;
  const local: LocalPoint[] = [];
  for (let i = 0; i < points.length; i += 2) {
    local.push(pointFrom<LocalPoint>(points[i] - x, points[i + 1] - y));
  }
  const arrow: NonDeleted<ExcalidrawArrowElement> = {
    ...newArrowElement({
      type: "arrow",
      x,
      y,
      strokeColor: color,
      roundness: { type: ROUNDNESS.PROPORTIONAL_RADIUS },
      startArrowhead: isDoubleArrow ? "arrow" : null,
      endArrowhead: "arrow",
      points: local,
    }),
    ...getSizeFromPoints(local),
  };
  // (the shown elements are kept for what they show)
  const copies = elements.map((element) => ({ ...element }));
  const scene = new Scene([...copies, arrow], { skipValidation: true });
  const appState = {
    bindMode: "orbit" as const,
    gridModeEnabled: false,
    gridSize: 20,
    isBindingEnabled: true,
    isMidpointSnappingEnabled: true,
    selectedLinearElement: null,
    zoom: { value: zoom } as Zoom,
  };
  // as the website does: the start when the pen comes down, the end at the lift
  for (const [i, isFirst] of [
    [0, true],
    [local.length - 1, false],
  ] as const) {
    bindOrUnbindBindingElement(
      arrow,
      new Map([[i, { point: arrow.points[i], isDragging: false }]]),
      points[2 * i],
      points[2 * i + 1],
      scene,
      appState,
      { newArrow: true, initialBinding: isFirst },
    );
  }
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  return {
    arrow: scene.getElement(arrow.id) as NonDeletedExcalidrawElement,
    changed: copies.filter(({ id, version }) => version !== versions.get(id)),
  };
};
