import { getSizeFromPoints, ROUNDNESS } from "@excalidraw/common";
import {
  bindOrUnbindBindingElement,
  isBindableElement,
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
import type { BindTarget } from "./render/drawBindTarget";

/**
 * R01: how near a shape (page units) an arrow's end binds to it: 24 dp on
 * the screen, for a pen or a finger, within the engine's range (15 to 30;
 * the website's is 15 at 100% zoom).
 */
export const getBindDistance = (zoom: number) =>
  Math.min(Math.max(24 / zoom, 15), 30);

/** the zoom with which the engine binds within `getBindDistance` (its
 * `maxBindingDistance_simple` is 15 / (zoom * 1.5) below 100%) */
const toBindingZoom = (zoom: number) => 10 / getBindDistance(zoom);

/** what the engine's binding reads of the editor's state */
export const getBindingState = (zoom: number) => ({
  bindMode: "orbit" as const,
  gridModeEnabled: false,
  gridSize: 20,
  isBindingEnabled: true,
  isMidpointSnappingEnabled: true,
  selectedLinearElement: null,
  zoom: { value: toBindingZoom(zoom) } as Zoom,
});

/** R01: the shapes arrows can bind to, for the highlight while drawing */
export const getBindTargets = (
  elements: readonly NonDeletedExcalidrawElement[],
): BindTarget[] =>
  elements.flatMap((element) =>
    isBindableElement(element)
      ? [
          {
            kind:
              element.type === "ellipse" || element.type === "diamond"
                ? element.type
                : "rectangle",
            x: element.x,
            y: element.y,
            width: element.width,
            height: element.height,
            angle: element.angle,
          },
        ]
      : [],
  );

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
  /** R01: off, the ends stay free (the website's Ctrl while drawing) */
  isBinding = true,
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
  const appState = getBindingState(zoom);
  // as the website does: the start when the pen comes down, the end at the lift
  for (const [i, isFirst] of isBinding
    ? ([
        [0, true],
        [local.length - 1, false],
      ] as const)
    : []) {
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
