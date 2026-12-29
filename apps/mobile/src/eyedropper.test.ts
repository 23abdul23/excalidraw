import { describe, expect, it } from "vitest";

import { convertToExcalidrawElements } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { getColorAt } from "./eyedropper";

const elements = convertToExcalidrawElements(
  [
    {
      type: "rectangle",
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      strokeColor: "#e03131",
      backgroundColor: "#ffec99",
      fillStyle: "solid",
    },
    {
      type: "ellipse",
      x: 200,
      y: 0,
      width: 100,
      height: 100,
      strokeColor: "#1971c2",
      backgroundColor: "transparent",
    },
    {
      type: "image",
      x: 400,
      y: 0,
      width: 100,
      height: 100,
      fileId: "picture" as never,
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];
const options = { zoom: 1, isFinger: false };

describe("getColorAt", () => {
  it("picks the colour of the element there, for a stroke or a fill", () => {
    expect(getColorAt(elements, { x: 50, y: 50 }, "strokeColor", options)).toBe(
      "#e03131",
    );
    expect(
      getColorAt(elements, { x: 50, y: 50 }, "backgroundColor", options),
    ).toBe("#ffec99");
  });

  it("picks the stroke's colour for a fill when there's no fill", () => {
    expect(
      getColorAt(elements, { x: 200, y: 50 }, "backgroundColor", options),
    ).toBe("#1971c2");
  });

  it("picks nothing on an empty spot or a picture", () => {
    expect(
      getColorAt(elements, { x: 150, y: 300 }, "strokeColor", options),
    ).toBeNull();
    expect(
      getColorAt(elements, { x: 450, y: 50 }, "strokeColor", options),
    ).toBeNull();
  });
});
