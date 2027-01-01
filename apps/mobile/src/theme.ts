import { applyDarkModeFilter, THEME } from "@excalidraw/common";
import { createContext, useContext } from "react";

import type { Theme } from "@excalidraw/element/types";

export type { Theme };

/** colours of the bars and messages, as on the website */
const UI = {
  [THEME.LIGHT]: {
    bar: "#ffffff",
    text: "#1e1e1e",
    muted: "#495057",
    button: "#f1f0ff",
    selected: "#e0dfff",
    selectedBorder: "#6965db",
    pressed: "#c4c2ff",
    notice: "#fff3bf",
    border: "#e9ecef",
    accent: "#6965db",
  },
  [THEME.DARK]: {
    bar: "#232329",
    text: "#e3e3e8",
    muted: "#b8b8c0",
    button: "#31303b",
    selected: "#403e6a",
    selectedBorder: "#a8a5ff",
    pressed: "#5650a8",
    notice: "#5c4813",
    border: "#3a3a44",
    accent: "#a8a5ff",
  },
};

export const getUI = (theme: Theme) => UI[theme];

export const ThemeContext = createContext<Theme>(THEME.LIGHT);

export const useUI = () => getUI(useContext(ThemeContext));

/** A colour of the drawing as it is shown: the website inverts the drawing
 * in the dark theme, keeping the hues. */
export const toShown = (color: string, theme: Theme) =>
  applyDarkModeFilter(color, theme === THEME.DARK);

export const RADIUS = { control: 12, panel: 16 };
