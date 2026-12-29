// S04: the eyedropper: "Pick from the page" in a colour sheet, then the pen
// or a finger on the page shows a magnifier, and the lift picks the colour
// of what is under it.
import { useSyncExternalStore } from "react";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { getElementAt } from "./hitTest";

import type { ColorKey } from "./colors";
import type { HitOptions } from "./hitTest";

/**
 * The colour to pick at a point: the one of the element there for this key,
 * else its other one (a stroke's colour for a background, as the website's
 * eyedropper picks what is seen); null where there is none (an empty spot,
 * a picture).
 */
export const getColorAt = (
  elements: readonly NonDeletedExcalidrawElement[],
  point: { x: number; y: number },
  key: ColorKey,
  options: HitOptions,
) => {
  const element = getElementAt(elements, point, options);
  if (!element || element.type === "image") {
    return null;
  }
  const other = key === "strokeColor" ? "backgroundColor" : "strokeColor";
  return (
    [element[key], element[other]].find(
      (color) => color && color !== "transparent",
    ) ?? null
  );
};

export type Eyedropper = {
  key: ColorKey;
  onPick: (color: string) => void;
};

let current: Eyedropper | null = null;
const listeners = new Set<() => void>();

/** Starts picking a colour from the page, or stops (null). */
export const setEyedropper = (next: Eyedropper | null) => {
  current = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** the colour being picked, if one is */
export const useEyedropper = () =>
  useSyncExternalStore(subscribe, () => current);
