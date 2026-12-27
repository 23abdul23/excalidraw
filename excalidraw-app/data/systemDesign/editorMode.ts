import { STORAGE_KEYS } from "../../app_constants";

/**
 * `system-design` only adds a component panel to the editor. The mode is a
 * preference of this browser: it's kept out of the app state so that it can't
 * reach the scene, exported files, collaboration or the undo history.
 */
export type EditorMode = "normal" | "system-design";

export const loadEditorMode = (): EditorMode => {
  try {
    return localStorage.getItem(STORAGE_KEYS.LOCAL_STORAGE_EDITOR_MODE) ===
      "system-design"
      ? "system-design"
      : "normal";
  } catch (error: any) {
    // Unable to access localStorage
    console.error(error);
    return "normal";
  }
};

export const saveEditorMode = (mode: EditorMode) => {
  try {
    localStorage.setItem(STORAGE_KEYS.LOCAL_STORAGE_EDITOR_MODE, mode);
  } catch (error: any) {
    // Unable to access localStorage
    console.error(error);
  }
};
