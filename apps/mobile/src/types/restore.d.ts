// `packages/excalidraw/data/restore.ts`, resolved by Metro and Vitest. Only its
// types are declared here: checking it would check the whole website package.
declare module "excalidraw-restore" {
  import type {
    ElementsMap,
    ExcalidrawElement,
  } from "@excalidraw/element/types";

  /** A repaired copy, or null if the type is unknown or the element unusable. */
  export const restoreElement: <T extends ExcalidrawElement>(
    element: T,
    targetElementsMap: Readonly<ElementsMap>,
    existingElementsMap: Readonly<ElementsMap> | null | undefined,
  ) => T | null;
}

// `packages/excalidraw/lasso/utils.ts`, the website's lasso rules, likewise.
declare module "excalidraw-lasso" {
  import type {
    ElementsMap,
    ExcalidrawElement,
  } from "@excalidraw/element/types";
  import type { GlobalPoint, LineSegment } from "@excalidraw/math/types";

  export const getLassoSelectedElementIds: (input: {
    lassoPath: GlobalPoint[];
    elements: readonly ExcalidrawElement[];
    elementsMap: ElementsMap;
    elementsSegments: Map<string, LineSegment<GlobalPoint>[]>;
    intersectedElements: Set<string>;
    enclosedElements: Set<string>;
    simplifyDistance?: number;
    mode?: "contain" | "overlap";
  }) => { selectedElementIds: string[] };
}
