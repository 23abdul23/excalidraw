import { useState } from "react";

import { reportError } from "./errors";

import type { Notes } from "./storage/notes";

/** The app's preferences, kept on this device (never in a note). */
export type Settings = {
  /** V01: the grid is shown, and what is drawn or moved snaps to it */
  isGrid: boolean;
  /** V02: what is moved snaps to the corners and centres of the rest */
  isSnapping: boolean;
  /** V08: a short hint about the current tool at the top */
  hasToolHints: boolean;
  /** L04: the minimap at the bottom right */
  hasMinimap: boolean;
  /** SD01: the System Design mode: the component bar and its tools */
  isSystemDesign: boolean;
  /** S03: the pinned colours, in their order */
  pinnedColors: string[];
  /** S03, X02: the pinned fonts (font families as text), in their order */
  pinnedFonts: string[];
  /** SD13: the edge the component bar is at (see `toEdge`) */
  componentBarEdge: string;
};

export const DEFAULT_SETTINGS: Settings = {
  isGrid: false,
  isSnapping: false,
  hasToolHints: true,
  hasMinimap: false,
  isSystemDesign: false,
  pinnedColors: [],
  pinnedFonts: [],
  componentBarEdge: "top",
};

export type SettingsStore = Pick<Notes, "getSettings" | "setSetting">;

/** The stored settings, with the defaults for those never set. */
export const loadSettings = async (store: SettingsStore) => {
  const stored = await store.getSettings();
  return Object.fromEntries(
    Object.entries(DEFAULT_SETTINGS).map(([key, value]) => [
      key,
      typeof stored[key] === typeof value ? stored[key] : value,
    ]),
  ) as Settings;
};

/** The settings, and a change that is saved (unless there's no store, as
 * for a demo). */
export const useSettings = (
  initial: Settings = DEFAULT_SETTINGS,
  store?: SettingsStore,
) => {
  const [settings, setSettings] = useState(initial);
  const change = (changed: Partial<Settings>) => {
    setSettings((old) => ({ ...old, ...changed }));
    for (const [key, value] of Object.entries(changed)) {
      store?.setSetting(key, value).catch(reportError);
    }
  };
  return [settings, change] as const;
};
