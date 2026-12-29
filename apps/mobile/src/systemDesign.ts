// SD02-SD06: the website's System Design components, placed on the page.
import {
  createComponentElements,
  getComponentFiles,
  SYSTEM_DESIGN_COMPONENTS,
} from "excalidraw-system-design";

import { arrayToMap } from "@excalidraw/common";
import { syncMovedIndices } from "@excalidraw/element";

import type {
  ExcalidrawElement,
  OrderedExcalidrawElement,
} from "@excalidraw/element/types";
import type { SystemDesignComponent } from "excalidraw-system-design";

import { tKey } from "./i18n";

import type { StoredFile } from "./storage/notes";

export type { SystemDesignComponent };

export const COMPONENTS = SYSTEM_DESIGN_COMPONENTS;

/**
 * Credits the owners of the logos ask for, wherever these appear: the
 * website's, in their fixed wording (neither translated nor shortened).
 */
export const LOGO_CREDITS = [
  "Redis is a registered trademark of Redis Ltd. Any rights therein are reserved to Redis Ltd.",
  "Oracle, Java, MySQL, and NetSuite are registered trademarks of Oracle and/or its affiliates. Other names may be trademarks of their respective owners.",
];

/** the components of each category, in the website's order */
export const getCategories = () => {
  const categories = new Map<string, SystemDesignComponent[]>();
  for (const component of COMPONENTS) {
    categories.set(component.category, [
      ...(categories.get(component.category) ?? []),
      component,
    ]);
  }
  return [...categories].map(([category, components]) => ({
    category,
    name: tKey(`systemDesign.categories.${category}`),
    components,
  }));
};

export const getComponentName = (component: SystemDesignComponent) =>
  tKey(component.labelKey);

/** A data URL's bytes. */
const toFile = (dataURL: string): StoredFile => {
  const [head, base64] = dataURL.split(",");
  const mimeType = /^data:([^;]+)/.exec(head)?.[1] ?? "image/png";
  const text = atob(base64);
  return {
    mimeType,
    bytes: Uint8Array.from(text, (char) => char.charCodeAt(0)),
  };
};

/**
 * A component's elements (a group: body with its label, decoration lines,
 * logo), centred on the point, indexed to go above `above` (the
 * topmost element), with the logo files they show.
 */
export const placeComponent = (
  component: SystemDesignComponent,
  center: { x: number; y: number },
  above?: ExcalidrawElement,
): {
  elements: ExcalidrawElement[];
  files: { id: string; file: StoredFile }[];
} => {
  const made = createComponentElements(
    component.id,
    getComponentName(component),
  );
  const left = Math.min(...made.map(({ x }) => x));
  const top = Math.min(...made.map(({ y }) => y));
  const right = Math.max(...made.map(({ x, width }) => x + width));
  const bottom = Math.max(...made.map(({ y, height }) => y + height));
  const dx = center.x - (left + right) / 2;
  const dy = center.y - (top + bottom) / 2;
  const elements = made.map((element) => ({
    ...element,
    x: element.x + dx,
    y: element.y + dy,
  })) as OrderedExcalidrawElement[];
  syncMovedIndices(
    above ? [above as OrderedExcalidrawElement, ...elements] : elements,
    arrayToMap(elements),
  );
  return {
    elements,
    files: Object.values(getComponentFiles(component.id) ?? {}).map(
      ({ id, dataURL }) => ({ id, file: toFile(dataURL) }),
    ),
  };
};

const REPEAT_OFFSET = 32;
const REPEATS_PER_DIAGONAL = 8;
const DIAGONALS = 4;

/** The nth of several placed in a row at the same view, shifted as on the
 * website so that none hides the ones before (in dp on the screen). */
export const offsetRepeat = (
  { x, y }: { x: number; y: number },
  repeat: number,
) => {
  const step = repeat % REPEATS_PER_DIAGONAL;
  const diagonal = Math.floor(repeat / REPEATS_PER_DIAGONAL) % DIAGONALS;
  return {
    x: x + (step + diagonal * 2) * REPEAT_OFFSET,
    y: y + step * REPEAT_OFFSET,
  };
};
