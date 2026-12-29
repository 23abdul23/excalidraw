// R07: a linked shape added next to the selected one, by the engine's
// flowchart (the website's Ctrl + arrow keys).
import {
  addNewNodes,
  isFlowchartNodeElement,
  Scene,
} from "@excalidraw/element";

import { moveSelected } from "./transform";

import type { Zoom } from "@excalidraw/common";
import type {
  ExcalidrawFlowchartNodeElement,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { FlowBox, FlowDirection } from "./render/drawFlowKnobs";

type Elements = readonly NonDeletedExcalidrawElement[];
type Node = NonDeleted<ExcalidrawFlowchartNodeElement>;

/** the selected shape, if it is one flowchart node (rectangle, diamond,
 * ellipse, sticky note), not locked */
export const getFlowNode = (selected: Elements) => {
  // (with its label, if it has one)
  const [node, ...others] = selected.filter(
    (element) => !(element.type === "text" && element.containerId),
  );
  return node && !others.length && isFlowchartNodeElement(node) && !node.locked
    ? (node as Node)
    : null;
};

export const toFlowBox = ({ x, y, width, height }: Node): FlowBox => ({
  x,
  y,
  width,
  height,
});

/**
 * A copy of the node in that direction, linked by a bound arrow, placed by
 * the engine, or centred on `at` if given. Gives what to add and the copies
 * of shapes that now list the arrow, for one step.
 */
export const addFlowNode = (
  elements: Elements,
  node: Node,
  direction: FlowDirection,
  zoom: number,
  at?: { x: number; y: number },
) => {
  // (the shown elements are kept for what they show)
  const copies = elements.map((element) => ({ ...element }));
  const versions = new Map(elements.map(({ id, version }) => [id, version]));
  const scene = new Scene(copies, { skipValidation: true });
  const start = scene.getElement(node.id) as Node;
  const { nodes } = addNewNodes(
    start,
    { currentItemEndArrowhead: "arrow", zoom: { value: zoom } as Zoom },
    direction,
    scene,
    1,
  );
  let changed = copies.filter(
    ({ id, version }) => version !== versions.get(id),
  );
  let added = [...nodes];
  const [newNode] = nodes;
  if (at) {
    const moved = new Map(
      moveSelected(
        [...copies, ...added],
        new Set([newNode.id]),
        at.x - (newNode.x + newNode.width / 2),
        at.y - (newNode.y + newNode.height / 2),
      ).map((element) => [element.id, element]),
    );
    const take = (element: NonDeletedExcalidrawElement) =>
      moved.get(element.id) ?? element;
    added = added.map(take);
    changed = [
      ...changed.map(take),
      ...[...moved.values()].filter(
        ({ id }) =>
          !added.some((element) => element.id === id) &&
          !changed.some((element) => element.id === id),
      ),
    ];
  }
  return { added, changed, nodeId: newNode.id };
};
