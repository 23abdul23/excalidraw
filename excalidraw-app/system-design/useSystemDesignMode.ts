import { useCallback, useState } from "react";

import {
  loadEditorMode,
  saveEditorMode,
} from "../data/systemDesign/editorMode";

/**
 * Whether the System Design UI is on. Kept outside of the editor's `appState`
 * so that it never reaches the scene, saved files, share links or collab.
 */
export const useSystemDesignMode = () => {
  const [enabled, setEnabled] = useState(
    () => loadEditorMode() === "system-design",
  );

  const setSystemDesignMode = useCallback((enabled: boolean) => {
    setEnabled(enabled);
    saveEditorMode(enabled ? "system-design" : "normal");
  }, []);

  return [enabled, setSystemDesignMode] as const;
};
