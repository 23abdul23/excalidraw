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
