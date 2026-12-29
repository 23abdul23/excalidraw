import {
  convertToExcalidrawElements,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { expect, it } from "vitest";

import { search } from "./search";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

setCustomTextMetricsProvider({ getLineWidth: (text) => 10 * text.length });

const elements = convertToExcalidrawElements(
  [
    { type: "text", id: "low", x: 0, y: 300, text: "a database\nfor users" },
    { type: "text", id: "high", x: 0, y: 0, text: "Users" },
    { type: "text", id: "other", x: 0, y: 100, text: "cache" },
    {
      type: "rectangle",
      id: "box",
      x: 0,
      y: 500,
      width: 100,
      height: 50,
      label: { text: "user service" },
    },
    {
      type: "frame",
      id: "frame",
      x: 0,
      y: 900,
      width: 100,
      height: 100,
      children: [],
      name: "Users frame",
    },
  ],
  { regenerateIds: false },
) as NonDeletedExcalidrawElement[];

it("finds frames, then texts and labels, top to bottom, in any case", () => {
  const found = search(elements, "USER");
  expect(found.map(({ id }) => id).slice(0, 3)).toEqual([
    "frame",
    "high",
    "low",
  ]);
  expect(found).toHaveLength(4);
  expect(found[2].preview).toBe("a database for users");
  expect(search(elements, "  ")).toEqual([]);
  expect(search(elements, "nothing")).toEqual([]);
});
