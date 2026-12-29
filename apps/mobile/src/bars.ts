// SD13: bars that move to an edge of the page and turn.

export type Edge = "top" | "bottom" | "left" | "right";

export const EDGES: readonly Edge[] = ["top", "bottom", "left", "right"];

export const isVertical = (edge: Edge) => edge === "left" || edge === "right";

/** a stored edge, or the start one if it isn't one */
export const toEdge = (value: unknown, start: Edge): Edge =>
  EDGES.includes(value as Edge) ? (value as Edge) : start;

/** The edge of a page this size nearest to the point, of all of them, or of
 * those along the axis asked for. */
export const getNearestEdge = (
  x: number,
  y: number,
  width: number,
  height: number,
  axis?: "horizontal" | "vertical",
): Edge => {
  const distances: [Edge, number][] = [
    ["top", y],
    ["bottom", height - y],
    ["left", x],
    ["right", width - x],
  ];
  return distances
    .filter(([edge]) => !axis || isVertical(edge) === (axis === "vertical"))
    .reduce((nearest, each) => (each[1] < nearest[1] ? each : nearest))[0];
};

/** a bar at this edge turned: to the nearest edge across, from the point
 * (the bar's middle) */
export const turnEdge = (
  edge: Edge,
  x: number,
  y: number,
  width: number,
  height: number,
) =>
  getNearestEdge(
    x,
    y,
    width,
    height,
    isVertical(edge) ? "horizontal" : "vertical",
  );
