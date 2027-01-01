// X07: a text grows with what is typed (auto-resize) until a side handle
// gives it a width it wraps at (the engine's resizeSingleTextElement does);
// "Enable text auto-resizing" in the long-press menu makes it grow again, as the
// website's actionTextAutoResize.
import { getFontString } from "@excalidraw/common";
import {
  getTextAnchorRatios,
  isBoundToContainer,
  isTextElement,
  measureText,
  updateBoundElements,
} from "@excalidraw/element";
import { pointFrom, pointRotateRads } from "@excalidraw/math";

import type {
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math";

import { change } from "./transform";

/** the selected free texts that wrap at a width they were given */
export const getFixedWidthTexts = (
  selected: readonly NonDeletedExcalidrawElement[],
) =>
  selected.filter(
    (element) =>
      isTextElement(element) &&
      !isBoundToContainer(element) &&
      !element.autoResize,
  );

/**
 * Copies of the elements changed by making these texts grow with what is
 * typed again: unwrapped, the point their alignment pins kept where it is,
 * the arrows bound to them following.
 */
export const resetTextWidth = (
  elements: readonly NonDeletedExcalidrawElement[],
  ids: ReadonlySet<string>,
) =>
  change(elements, ids, (scene, selected) => {
    for (const text of getFixedWidthTexts(
      selected,
    ) as ExcalidrawTextElement[]) {
      const metrics = measureText(
        text.originalText,
        getFontString(text),
        text.lineHeight,
      );
      const anchor = getTextAnchorRatios(text);
      const getOffset = (width: number, height: number) =>
        pointRotateRads(
          pointFrom<GlobalPoint>(
            width * (anchor.x - 0.5),
            height * (anchor.y - 0.5),
          ),
          pointFrom<GlobalPoint>(0, 0),
          text.angle,
        );
      const [x0, y0] = getOffset(text.width, text.height);
      const [x1, y1] = getOffset(metrics.width, metrics.height);
      scene.mutateElement(text, {
        autoResize: true,
        width: metrics.width,
        height: metrics.height,
        x: text.x + (text.width - metrics.width) / 2 + x0 - x1,
        y: text.y + (text.height - metrics.height) / 2 + y0 - y1,
        text: text.originalText,
      });
      updateBoundElements(text as NonDeletedExcalidrawElement, scene);
    }
  });
