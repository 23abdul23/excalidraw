import {
  arrayToMap,
  COLOR_PALETTE,
  DEFAULT_ELEMENT_BACKGROUND_COLOR_INDEX,
  getSizeFromPoints,
} from "@excalidraw/common";
import {
  computeBucketFillPolygon,
  isBucketFillCompatible,
  isRestylableFill,
  newLinearElement,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type {
  ElementsMap,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { GlobalPoint, LocalPoint } from "@excalidraw/math";

export type FillResult =
  /** a new fill, to go below `belowId` (on top without it) */
  | { add: NonDeletedExcalidrawElement; belowId?: string }
  /** an existing fill in the new colour */
  | { restyle: NonDeletedExcalidrawElement }
  | { error: string }
  | null;

/**
 * The background shade of the pen's colour (the website's background picks);
 * green for black, as the website falls back to it.
 */
export const getFillColor = (penColor: string) => {
  const shades = Object.values(COLOR_PALETTE).find(
    (shades) => Array.isArray(shades) && shades.includes(penColor),
  ) as readonly string[] | undefined;
  return (shades ?? COLOR_PALETTE.green)[
    DEFAULT_ELEMENT_BACKGROUND_COLOR_INDEX
  ];
};

/**
 * The website's bucket fill at a point (its App.bucketFill): a strokeless,
 * closed line over the region enclosed there, placed in the order the engine
 * says; a tap on an existing fill gives it the new colour. `hit` is the
 * element at the point. Null when nothing changes or the paper is empty.
 */
export const bucketFill = (
  { x, y }: { x: number; y: number },
  elements: readonly NonDeletedExcalidrawElement[],
  hit: NonDeletedExcalidrawElement | null,
  color: string,
): FillResult => {
  const point = pointFrom<GlobalPoint>(x, y);
  const elementsMap = arrayToMap(elements) as unknown as ElementsMap;
  const result = computeBucketFillPolygon({ point, elements, elementsMap });
  const restyle = () =>
    hit && hit.backgroundColor !== color
      ? { restyle: { ...hit, backgroundColor: color } }
      : null;
  if (!result.ok) {
    if (hit && isBucketFillCompatible(hit)) {
      return restyle();
    }
    return result.reason === "too_complex"
      ? { error: "This region is too complex to fill." }
      : result.reason === "no_owner"
      ? null
      : { error: "Couldn't find an enclosed region to fill here." };
  }
  if (
    hit &&
    isRestylableFill({
      hitElement: hit,
      scenePoints: result.scenePoints,
      elementsMap,
    })
  ) {
    return restyle();
  }
  const [originX, originY] = result.scenePoints[0];
  const points = result.scenePoints.map(([px, py]) =>
    pointFrom<LocalPoint>(px - originX, py - originY),
  );
  const owner = result.ownerId ? elementsMap.get(result.ownerId) : null;
  const add = newLinearElement({
    type: "line",
    x: originX,
    y: originY,
    ...getSizeFromPoints(points),
    points,
    polygon: true,
    strokeColor: "transparent",
    backgroundColor: color,
    fillStyle: "solid",
    strokeWidth: 1,
    strokeStyle: "solid",
    roughness: 0,
    roundness: null,
    frameId: owner ? (owner.type === "frame" ? owner.id : owner.frameId) : null,
    groupIds: owner ? owner.groupIds : [],
  });
  const { placement, elementId } = result.insertion;
  const at = elements.findIndex(({ id }) => id === elementId);
  return {
    add,
    belowId:
      placement === "below" ? elementId : elements[at + 1]?.id ?? undefined,
  };
};
