import {
  DEFAULT_ELEMENT_PROPS,
  DEFAULT_ELEMENT_STROKE_WIDTH_KEY,
} from "@excalidraw/common";
import { convertToShape } from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { Zoom } from "@excalidraw/common";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math";

import { arrowToElement } from "./arrows";

/**
 * The shape that a sketch with the pen (x, y and pressure of each point, in
 * page units) looks like, by the engine's `convertToShape` (the website's
 * "draw to shape" tool), in its default style in the pen's colour; null if
 * it looks like none, to keep it as a stroke. As on the website, a line
 * from a shape to elsewhere becomes an arrow, and arrows bind to the shapes
 * at their ends. `changed` are those shapes, to save in the same step.
 */
export const sketchToShape = (
  penPoints: readonly number[],
  color: string,
  elements: readonly NonDeletedExcalidrawElement[],
  zoom: number,
): {
  element: NonDeletedExcalidrawElement;
  changed: NonDeletedExcalidrawElement[];
} | null => {
  const points: GlobalPoint[] = [];
  for (let i = 0; i < penPoints.length; i += 3) {
    points.push(pointFrom<GlobalPoint>(penPoints[i], penPoints[i + 1]));
  }
  const shape = convertToShape(
    points,
    {
      zoom: { value: zoom } as Zoom,
      currentItemRoundness: "round",
      currentItemRoughness: DEFAULT_ELEMENT_PROPS.roughness,
      currentItemBackgroundColor: DEFAULT_ELEMENT_PROPS.backgroundColor,
      currentItemStrokeColor: color,
      currentItemFillStyle: DEFAULT_ELEMENT_PROPS.fillStyle,
      currentItemOpacity: DEFAULT_ELEMENT_PROPS.opacity,
      currentItemStrokeStyle: DEFAULT_ELEMENT_PROPS.strokeStyle,
      currentItemStrokeWidthKey: DEFAULT_ELEMENT_STROKE_WIDTH_KEY,
      currentItemStartArrowhead: null,
      currentItemEndArrowhead: "arrow",
    },
    new Map(elements.map((element) => [element.id, element])),
    null,
  );
  if (!shape) {
    return null;
  }
  if (shape.type === "line" || shape.type === "arrow") {
    const last = shape.points[shape.points.length - 1];
    const [x0, y0] = shape.points[0];
    const { arrow, changed } = arrowToElement(
      {
        points: [
          shape.x + x0,
          shape.y + y0,
          shape.x + last[0],
          shape.y + last[1],
        ],
        isClosed: false,
      },
      color,
      elements,
      zoom,
    );
    const start =
      arrow.type === "arrow" ? arrow.startBinding?.elementId : undefined;
    const end =
      arrow.type === "arrow" ? arrow.endBinding?.elementId : undefined;
    // (a line within one shape is a note on it, not a connector)
    if (shape.type === "arrow" || ((start || end) && start !== end)) {
      return { element: arrow, changed };
    }
  }
  return { element: shape, changed: [] };
};
