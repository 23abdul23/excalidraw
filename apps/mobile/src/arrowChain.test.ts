import { convertToExcalidrawElements } from "@excalidraw/element";
import { expect, it } from "vitest";

import { arrowToElement } from "./arrows";

import type {
  ExcalidrawArrowElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

// SD08: arrows drawn one after another, as in a diagram
it("never grabs or binds to the arrow drawn before", () => {
  const shapes = convertToExcalidrawElements(
    [{ type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 }],
    { regenerateIds: false },
  ) as NonDeletedExcalidrawElement[];
  const first = arrowToElement(
    { points: [50, 50, 400, 50], isClosed: false },
    "#000",
    shapes,
    1,
  );
  const elements = [
    ...shapes.map(
      (shape) => first.changed.find(({ id }) => id === shape.id) ?? shape,
    ),
    first.arrow,
  ];
  // (starts where the first one ends)
  const second = arrowToElement(
    { points: [400, 50, 400, 300], isClosed: false },
    "#000",
    elements,
    1,
  );
  expect(second.arrow.id).not.toBe(first.arrow.id);
  expect((second.arrow as ExcalidrawArrowElement).startBinding).toBeNull();
  expect(second.changed.map(({ id }) => id)).not.toContain(first.arrow.id);
});
