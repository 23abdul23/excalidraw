// R05 and R06: the points of a line or arrow edited (moved, added, deleted),
// and an elbow arrow's segments moved, by the engine's LinearElementEditor.
import {
  bindOrUnbindBindingElement,
  isArrowElement,
  isElbowArrow,
  isLinearElement,
  LinearElementEditor,
} from "@excalidraw/element";
import { pointFrom } from "@excalidraw/math";

import { getBindingState } from "./arrows";
import { change } from "./transform";

import type {
  ExcalidrawLinearElement,
  ElementsMap,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math";
import type { LineKnobs } from "./render/drawLineKnobs";

type Elements = readonly NonDeletedExcalidrawElement[];
type Line = NonDeleted<ExcalidrawLinearElement>;

/** the selected line or arrow, if it is the only one and not locked */
export const getEditableLine = (selected: Elements) => {
  const [line, ...others] = selected.filter(
    (element) => !(element.type === "text" && element.containerId),
  );
  return line && !others.length && isLinearElement(line) && !line.locked
    ? (line as Line)
    : null;
};

/** Its points and the middles of its segments, on the page. An elbow arrow
 * shows only its ends, and its segments' middles move the segments. */
export const getLineKnobs = (
  line: Line,
  elementsMap: ElementsMap,
): LineKnobs => {
  const points = LinearElementEditor.getPointsGlobalCoordinates(
    line,
    elementsMap,
  );
  const isElbow = isElbowArrow(line);
  const mids: number[] = [];
  for (let i = 1; i < points.length; i++) {
    mids.push(
      (points[i - 1][0] + points[i][0]) / 2,
      (points[i - 1][1] + points[i][1]) / 2,
    );
  }
  const shown = isElbow ? [points[0], points[points.length - 1]] : points;
  return {
    points: shown.flatMap(([x, y]) => [x, y]),
    indices: isElbow ? [0, points.length - 1] : points.map((_, i) => i),
    mids,
    isElbow,
  };
};

const edit = (
  elements: Elements,
  id: string,
  run: (line: Line, scene: Parameters<Parameters<typeof change>[2]>[0]) => void,
) =>
  change(elements, new Set([id]), (scene, [line]) => {
    if (line && isLinearElement(line)) {
      run(line as Line, scene);
    }
  });

/** Copies of the line with point `index` moved to a point of the page; an
 * arrow's end binds or unbinds where it lands, as on the website. */
export const movePoint = (
  elements: Elements,
  id: string,
  index: number,
  at: { x: number; y: number },
  zoom: number,
) =>
  edit(elements, id, (line, scene) => {
    const elementsMap = scene.getNonDeletedElementsMap();
    const point = LinearElementEditor.pointFromAbsoluteCoords(
      line,
      pointFrom<GlobalPoint>(at.x, at.y),
      elementsMap,
    );
    LinearElementEditor.movePoints(
      line,
      scene,
      new Map([[index, { point, isDragging: false }]]),
    );
    const isEnd = index === 0 || index === line.points.length - 1;
    if (isEnd && isArrowElement(line)) {
      bindOrUnbindBindingElement(
        line,
        new Map([[index, { point: line.points[index], isDragging: false }]]),
        at.x,
        at.y,
        scene,
        getBindingState(zoom),
      );
    }
  });

/** Copies of the line with a point added in segment `segment` (between
 * points segment - 1 and segment), at a point of the page. */
export const addPoint = (
  elements: Elements,
  id: string,
  segment: number,
  at: { x: number; y: number },
) =>
  edit(elements, id, (line, scene) => {
    const point = LinearElementEditor.pointFromAbsoluteCoords(
      line,
      pointFrom<GlobalPoint>(at.x, at.y),
      scene.getNonDeletedElementsMap(),
    );
    scene.mutateElement(line, {
      points: [
        ...line.points.slice(0, segment),
        point,
        ...line.points.slice(segment),
      ],
    });
  });

/** Copies of the line without point `index`; a line keeps two points. */
export const deletePoint = (elements: Elements, id: string, index: number) =>
  edit(elements, id, (line, scene) => {
    if (line.points.length > 2 && !isElbowArrow(line)) {
      LinearElementEditor.deletePoints(
        line,
        {
          state: { selectedLinearElement: null },
          scene,
        } as unknown as Parameters<typeof LinearElementEditor.deletePoints>[1],
        [index],
      );
    }
  });

/** R06: copies of the elbow arrow with segment `segment` moved through a
 * point of the page (across it; the route keeps its ends). */
export const moveSegment = (
  elements: Elements,
  id: string,
  segment: number,
  at: { x: number; y: number },
) =>
  edit(elements, id, (line, scene) => {
    if (isElbowArrow(line)) {
      LinearElementEditor.moveFixedSegment(
        new LinearElementEditor(line, scene.getNonDeletedElementsMap()),
        segment,
        at.x,
        at.y,
        scene,
      );
    }
  });
