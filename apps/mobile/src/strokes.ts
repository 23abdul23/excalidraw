import {
  DEFAULT_STROKE_STREAMLINE_PRECISE,
  FREEDRAW_STROKE_WIDTH,
} from "@excalidraw/common";
import { newFreeDrawElement, ShapeCache } from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";
import type { LocalPoint } from "@excalidraw/math";

export const strokeToElement = (): ExcalidrawFreeDrawElement =>
  newFreeDrawElement({
    type: "freedraw",
    x: 100,
    y: 100,
    strokeWidth: FREEDRAW_STROKE_WIDTH.medium,
    simulatePressure: false,
    strokeOptions: {
      variability: "constant",
      streamline: DEFAULT_STROKE_STREAMLINE_PRECISE,
    },
    points: [pointFrom<LocalPoint>(0, 0), pointFrom<LocalPoint>(200, 90)],
    pressures: [0.5, 0.5],
  });

export const elementToPath = (element: ExcalidrawFreeDrawElement) =>
  String(ShapeCache.generateElementShape(element, null).at(-1));
