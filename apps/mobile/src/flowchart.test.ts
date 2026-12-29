import { convertToExcalidrawElements } from "@excalidraw/element";
import { describe, expect, it, vi } from "vitest";

import { addFlowNode, getFlowNode, toFlowBox } from "./flowchart";

import type {
  ExcalidrawArrowElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

vi.mock("react-native-skia", () =>
  import("./testing/skia").then((skia) => skia.loadSkia()),
);

const { getFlowKnobAt } = await import("./render/drawFlowKnobs");

const elements = convertToExcalidrawElements(
  [{ type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 60 }],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

describe("R07 flowchart", () => {
  it("has four knobs around the shape", () => {
    const box = toFlowBox(getFlowNode(elements)!);
    expect(getFlowKnobAt(box, 50, -84, 1)).toBe("up");
    expect(getFlowKnobAt(box, 184, 30, 1)).toBe("right");
    expect(getFlowKnobAt(box, 50, 144, 1)).toBe("down");
    expect(getFlowKnobAt(box, -84, 30, 1)).toBe("left");
    expect(getFlowKnobAt(box, 50, 30, 1)).toBe(null);
    // the rotation handle, 42 dp above
    expect(getFlowKnobAt(box, 50, -42, 1)).toBe(null);
  });

  it("adds a linked copy to the right", () => {
    const node = getFlowNode(elements)!;
    const { added, changed, nodeId } = addFlowNode(elements, node, "right", 1);
    const [copy, arrow] = added as [
      NonDeletedExcalidrawElement,
      ExcalidrawArrowElement,
    ];
    expect(copy).toMatchObject({ id: nodeId, type: "rectangle", width: 100 });
    expect(copy.x).toBeGreaterThan(100);
    expect(copy.y).toBe(0);
    expect(arrow.startBinding?.elementId).toBe("a");
    expect(arrow.endBinding?.elementId).toBe(nodeId);
    expect(changed.map(({ id }) => id)).toEqual(["a"]);
  });

  it("places the copy where it was dragged, the arrow following", () => {
    const node = getFlowNode(elements)!;
    const { added, nodeId } = addFlowNode(elements, node, "down", 1, {
      x: 300,
      y: 400,
    });
    const copy = added.find(({ id }) => id === nodeId)!;
    expect(copy.x + copy.width / 2).toBeCloseTo(300);
    expect(copy.y + copy.height / 2).toBeCloseTo(400);
    const arrow = added.find(
      ({ type }) => type === "arrow",
    ) as ExcalidrawArrowElement;
    const [, end] = [arrow.points[0], arrow.points[arrow.points.length - 1]];
    // its end near the moved copy
    expect(arrow.y + end[1]).toBeGreaterThan(300);
    expect(arrow.endBinding?.elementId).toBe(nodeId);
  });
});
