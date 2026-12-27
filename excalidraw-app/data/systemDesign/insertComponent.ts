import { arrayToMap } from "@excalidraw/common";
import { syncMovedIndices } from "@excalidraw/element";

import type { AppClassProperties } from "@excalidraw/excalidraw/types";

import { createComponentElements } from "./components";

import type { SystemDesignComponentId } from "./components";

/**
 * Inserts a component centered on the position, selected, as a single undo
 * step. It becomes a part of the frame at the position, if there is one.
 *
 * @returns whether it was inserted — it isn't in view mode
 */
export const insertComponent = (
  app: AppClassProperties,
  id: SystemDesignComponentId,
  label: string,
  position: { clientX: number; clientY: number },
): boolean => {
  if (app.state.viewModeEnabled) {
    return false;
  }

  const existingIds = new Set(
    app.scene.getElementsIncludingDeleted().map((element) => element.id),
  );

  app.addElementsFromPasteOrLibrary({
    elements: createComponentElements(id, label, app.renderEnvironment),
    files: null,
    position,
  });

  if (id === "boundary") {
    // A labelled shape is hit anywhere inside: on top, it would keep what it
    // was placed around from being selected. (Not in a frame, whose children
    // have to stay together.)
    const elements = app.scene.getElementsIncludingDeleted();
    const inserted = elements.filter((element) => !existingIds.has(element.id));

    if (inserted.every((element) => !element.frameId)) {
      const nextElements = [
        ...inserted,
        ...elements.filter((element) => existingIds.has(element.id)),
      ];
      app.scene.replaceAllElements(
        syncMovedIndices(nextElements, arrayToMap(inserted)),
      );
    }
  }

  return true;
};
