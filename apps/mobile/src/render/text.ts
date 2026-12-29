import { getFontString, getVerticalOffset } from "@excalidraw/common";
import {
  getLineHeightInPx,
  setCustomTextMetricsProvider,
} from "@excalidraw/element";
import { Skia } from "react-native-skia";

import type { ExcalidrawTextElement } from "@excalidraw/element/types";

import FONT_FILES from "../../assets/fonts/files.json";
import { toShown } from "../theme";

import type { Theme } from "../theme";
import type {
  SkCanvas,
  SkData,
  SkTypefaceFontProvider,
} from "react-native-skia";

/** Android's own fonts, for what the app's fonts lack (Chinese, emoji, ...) */
const SYSTEM_FAMILIES = new Set(["sans-serif", "monospace"]);
/** how the engine names a custom font in a CSS font string */
const CUSTOM_FONT_PREFIX = "xf-";

let fonts: SkTypefaceFontProvider | null = null;

/**
 * Makes the app's fonts available for drawing and measuring. Each file has a
 * family of its own, as Skia takes only the first file of a family, while the
 * website splits a font into files by script.
 */
export const registerFonts = (read: (file: string) => SkData) => {
  const provider = Skia.TypefaceFontProvider.Make();
  for (const file of Object.values(FONT_FILES).flat()) {
    provider.registerFont(Skia.Typeface.MakeFromData(read(file)), file);
  }
  fonts = provider;
  // the engine measures with this, to wrap text and size its elements
  setCustomTextMetricsProvider({
    getLineWidth: (text, font) => makeLine(text, font).getMaxIntrinsicWidth(),
  });
};

/** the files of each family of a CSS font string, such as the engine makes */
const parseFont = (font: string) => {
  const [, size, families] = /^([\d.]+)px (.*)$/.exec(font) ?? ["", "20", ""];
  return {
    fontSize: Number(size),
    fontFamilies: families
      .split(",")
      .map((family) => family.trim())
      .flatMap((family) =>
        family in FONT_FILES
          ? FONT_FILES[family as keyof typeof FONT_FILES]
          : SYSTEM_FAMILIES.has(family)
          ? [family]
          : // X03: a font the app hasn't (a Google font, by the engine's name
          // for it) is drawn and measured with the website's sans-serif
          family.startsWith(CUSTOM_FONT_PREFIX)
          ? FONT_FILES.Nunito
          : [],
      ),
  };
};

/** one line of text, laid out without wrapping */
const makeLine = (text: string, font: string, color = "#000000") => {
  if (!fonts) {
    throw new Error("The fonts aren't loaded");
  }
  const paragraph = Skia.ParagraphBuilder.Make({}, fonts)
    .pushStyle({ ...parseFont(font), color: Skia.Color(color) })
    .addText(text)
    .build();
  paragraph.layout(1e6);
  return paragraph;
};

/**
 * Draws a text element from its position, as the website does: line by line,
 * each on its baseline, aligned within the element's width.
 */
export const drawText = (
  canvas: SkCanvas,
  element: ExcalidrawTextElement,
  theme: Theme,
) => {
  const font = getFontString(element);
  const lineHeight = getLineHeightInPx(element.fontSize, element.lineHeight);
  const baseline = getVerticalOffset(
    element.fontFamily,
    element.fontSize,
    lineHeight,
  );
  const align =
    element.textAlign === "center"
      ? 0.5
      : element.textAlign === "right"
      ? 1
      : 0;
  element.text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .forEach((text, i) => {
      if (!text) {
        return;
      }
      const line = makeLine(text, font, toShown(element.strokeColor, theme));
      const [{ baseline: ascent }] = line.getLineMetrics();
      line.paint(
        canvas,
        align * (element.width - line.getMaxIntrinsicWidth()),
        i * lineHeight + baseline - ascent,
      );
    });
};

/** One line of text in a CSS font, its baseline at y, ending at `right`. */
export const drawLineEndingAt = (
  canvas: SkCanvas,
  text: string,
  font: string,
  color: string,
  right: number,
  y: number,
) => {
  const line = makeLine(text, font, color);
  const [{ baseline: ascent }] = line.getLineMetrics();
  line.paint(canvas, right - line.getMaxIntrinsicWidth(), y - ascent);
};
