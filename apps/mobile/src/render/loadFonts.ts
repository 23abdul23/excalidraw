import { loadData } from "react-native-skia";

import { FONT_ASSETS } from "../../assets/fonts/assets";
import FONT_FILES from "../../assets/fonts/files.json";

import { registerFonts } from "./text";

/** Loads the fonts that the app ships with; once, before text is drawn. */
export const loadFonts = async () => {
  const files = Object.values(FONT_FILES).flat();
  const data = await Promise.all(
    files.map((file) => loadData(FONT_ASSETS[file], (bytes) => bytes)),
  );
  registerFonts((file) => {
    const bytes = data[files.indexOf(file)];
    if (!bytes) {
      throw new Error(`The font ${file} is missing`);
    }
    return bytes;
  });
};
