import { getFreedrawOutlinePoints } from "@excalidraw/element";
import { Skia } from "react-native-skia";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

/**
 * The outline of a stroke, from the element's position. Curves through the engine's
 * outline points like its own `getSvgPathFromStroke` does. That one isn't used
 * because it breaks numbers with an exponent (-8.57e-17 becomes -8.57).
 */
export const getStrokePath = (element: ExcalidrawFreeDrawElement) => {
  const points = getFreedrawOutlinePoints(element);
  const path = Skia.PathBuilder.Make();
  path.moveTo(...points[0]);
  points.forEach(([x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    path.quadTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
  });
  return path.close().detach();
};
