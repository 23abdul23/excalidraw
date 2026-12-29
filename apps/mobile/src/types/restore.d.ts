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

// `packages/excalidraw/snapping.ts`, the website's snap points, likewise.
declare module "excalidraw-snapping" {
  import type {
    ElementsMap,
    NonDeletedExcalidrawElement,
  } from "@excalidraw/element/types";
  import type { GlobalPoint } from "@excalidraw/math/types";

  type View = {
    width: number;
    height: number;
    zoom: { value: number };
    offsetLeft: number;
    offsetTop: number;
    scrollX: number;
    scrollY: number;
  };

  /** the corners and centres of the visible elements not selected */
  export const getReferenceSnapPoints: (
    elements: readonly NonDeletedExcalidrawElement[],
    selectedElements: readonly NonDeletedExcalidrawElement[],
    appState: View,
    elementsMap: ElementsMap,
  ) => GlobalPoint[];

  export const getElementsCorners: (
    elements: readonly NonDeletedExcalidrawElement[],
    elementsMap: ElementsMap,
  ) => GlobalPoint[];

  /** in page units */
  export const getSnapDistance: (zoom: number) => number;
}

// `packages/excalidraw/renderer/staticSvgScene.ts`, the website's SVG
// renderer, and `packages/sloppy`, its rough.js, likewise (E03).
declare module "excalidraw-svg" {
  import type {
    ElementsMap,
    NonDeletedExcalidrawElement,
  } from "@excalidraw/element/types";

  export const renderSceneToSvg: (
    elements: readonly NonDeletedExcalidrawElement[],
    elementsMap: ElementsMap,
    rsvg: unknown,
    svgRoot: unknown,
    files: Record<string, unknown>,
    renderConfig: {
      offsetX: number;
      offsetY: number;
      isExporting: boolean;
      exportWithDarkMode: boolean;
      renderEmbeddables: boolean;
      frameRendering: {
        enabled: boolean;
        clip: boolean;
        name: boolean;
        outline: boolean;
      };
      canvasBackgroundColor: string;
      embedsValidationStatus: Map<string, boolean>;
      reuseImages: boolean;
      theme: "light" | "dark";
    },
  ) => void;
}

declare module "excalidraw-sloppy" {
  export const rough: { svg: (svg: unknown) => unknown };
}

// `packages/excalidraw/data/encode.ts`, the website's scene compression.
declare module "excalidraw-encode" {
  export const encode: (options: { text: string; compress?: boolean }) => {
    version: "1";
    encoding: "bstring";
    compressed: boolean;
    encoded: string;
  };
}
