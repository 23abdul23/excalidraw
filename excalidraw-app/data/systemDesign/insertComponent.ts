import type { AppClassProperties } from "@excalidraw/excalidraw/types";

import { createComponentElements, getComponentFiles } from "./components";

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

  app.addElementsFromPasteOrLibrary({
    elements: createComponentElements(id, label, app.renderEnvironment),
    files: getComponentFiles(id),
    position,
  });

  return true;
};
