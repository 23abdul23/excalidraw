import {
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  getLineHeight,
} from "@excalidraw/common";
import { newTextElement } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

/** the height of a line of new text, in page units */
export const TEXT_LINE_HEIGHT =
  DEFAULT_FONT_SIZE * getLineHeight(DEFAULT_FONT_FAMILY);

/**
 * New text typed where the page was tapped (its first line centred on that
 * point), in the website's default style in the pen's colour; null if it is
 * only spaces, as the website then adds nothing.
 */
export const textToElement = (
  text: string,
  at: { x: number; y: number },
  color: string,
): NonDeletedExcalidrawElement | null =>
  text.trim()
    ? newTextElement({
        text,
        x: at.x,
        y: at.y - TEXT_LINE_HEIGHT / 2,
        strokeColor: color,
        fontSize: DEFAULT_FONT_SIZE,
        fontFamily: DEFAULT_FONT_FAMILY,
        textAlign: "left",
        verticalAlign: "top",
      })
    : null;
