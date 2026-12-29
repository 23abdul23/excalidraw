// T15: frames, as the website draws and names them.
import {
  arrayToMap,
  FONT_FAMILY,
  FRAME_STYLE,
  getFontString,
  removeDarkModeFilter,
  THEME,
} from "@excalidraw/common";
import {
  getBoundTextElement,
  getElementsInNewFrame,
  getFrameLikeTitle,
  getLineWidth,
  isFrameLikeElement,
  newElementWith,
  newFrameElement,
  newTextElement,
} from "@excalidraw/element";

import type {
  ExcalidrawFrameLikeElement,
  ExcalidrawTextElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import type { Theme } from "./theme";

/** A new frame in this box, in the website's frame style. */
export const frameToElement = (box: {
  x: number;
  y: number;
  width: number;
  height: number;
}) => newFrameElement({ ...box, locked: false, ...FRAME_STYLE });

/**
 * The elements a new frame takes in, as on the website: those completely
 * inside it (groups only whole, other frames and their children left out),
 * with their labels, now in the frame.
 */
export const getAddedToFrame = (
  frame: ExcalidrawFrameLikeElement,
  elements: readonly NonDeletedExcalidrawElement[],
): NonDeletedExcalidrawElement[] => {
  const elementsMap = arrayToMap(elements);
  const inside = getElementsInNewFrame(elements, frame, elementsMap);
  const frames = new Set(inside.filter(isFrameLikeElement).map(({ id }) => id));
  const added = new Set<NonDeletedExcalidrawElement>();
  for (const element of inside as NonDeletedExcalidrawElement[]) {
    if (
      element.id === frame.id ||
      isFrameLikeElement(element) ||
      (element.frameId && frames.has(element.frameId))
    ) {
      continue;
    }
    added.add(element);
    const label = getBoundTextElement(element, elementsMap);
    if (label) {
      added.add(label);
    }
  }
  return [...added]
    .filter((element) => element.frameId !== frame.id)
    .map((element) => newElementWith(element, { frameId: frame.id }));
};

/**
 * The frame's name as the website exports it: a text element just above the
 * frame's top left, cut short with "..." to the frame's width.
 */
export const getFrameTitle = (
  frame: ExcalidrawFrameLikeElement,
  theme: Theme,
): ExcalidrawTextElement => {
  const style = {
    fontFamily: FONT_FAMILY.Helvetica,
    fontSize: FRAME_STYLE.nameFontSize,
  };
  const font = getFontString(style);
  let text = getFrameLikeTitle(frame);
  if (getLineWidth(text, font) > frame.width) {
    let cut = "";
    for (let i = text.length; i >= 0; i--) {
      if (getLineWidth(`${text.slice(0, i)}...`, font) <= frame.width) {
        cut = `${text.slice(0, i)}...`;
        break;
      }
    }
    text = cut;
  }
  const title = newTextElement({
    ...style,
    x: frame.x,
    y: frame.y - FRAME_STYLE.nameOffsetY,
    lineHeight:
      FRAME_STYLE.nameLineHeight as ExcalidrawTextElement["lineHeight"],
    strokeColor:
      theme === THEME.DARK
        ? // (shown through the dark mode filter, as on the website)
          removeDarkModeFilter(FRAME_STYLE.nameColorDarkTheme)
        : FRAME_STYLE.nameColorLightTheme,
    text,
  });
  return { ...title, y: title.y - title.height };
};

/** Whether x, y is on the frame's name (or where it would be, if empty). */
export const isOnFrameTitle = (
  frame: ExcalidrawFrameLikeElement,
  x: number,
  y: number,
  slop: number,
) => {
  const title = getFrameTitle(frame, THEME.LIGHT);
  const width = Math.max(title.width, 4 * FRAME_STYLE.nameFontSize);
  return (
    x >= title.x - slop &&
    x <= title.x + width + slop &&
    y >= title.y - slop &&
    y <= frame.y + slop / 2
  );
};

/** The ids of the elements in these frames. */
export const getChildIds = (
  frameIds: ReadonlySet<string>,
  elements: readonly NonDeletedExcalidrawElement[],
) =>
  elements
    .filter(({ frameId }) => frameId && frameIds.has(frameId))
    .map(({ id }) => id);
