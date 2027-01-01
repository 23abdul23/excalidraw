import { StatusBar } from "react-native";

import { RADIUS } from "./theme";

// (apart from theme.ts, which tests load without React Native)

/** under the status bar: where what floats over the page starts */
export const TOP_OFFSET = (StatusBar.currentHeight ?? 0) + 8;

/** a card that floats over the page; add `backgroundColor: ui.bar` and
 * `borderColor: ui.border` */
export const FLOATING = {
  borderRadius: RADIUS.panel,
  borderWidth: 1,
  elevation: 4,
} as const;
