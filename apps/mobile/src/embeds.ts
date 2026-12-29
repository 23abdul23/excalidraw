// T16: web embeds, shown as link cards that open in the browser (Android has
// no DOM to run the page inside the drawing).
import { normalizeLink } from "@excalidraw/common";
import {
  getDefaultRoundnessTypeForElement,
  getEmbedLink,
  isIframeLikeElement,
  newEmbeddableElement,
} from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

const isWebLink = (link: string) => {
  try {
    const { protocol } = new URL(link);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

/** The web address typed, made safe as on the website; https if it has no
 * scheme. Null if it isn't a web address. */
export const toEmbedLink = (text: string) => {
  const trimmed = text.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  const link = normalizeLink(
    /^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`,
  );
  return isWebLink(link) ? link : null;
};

/**
 * A web embed of the link, as the website makes one when a link is pasted:
 * at the size the engine gives that kind of page, here around `center`.
 */
export const embedToElement = (
  link: string,
  center: { x: number; y: number },
) => {
  const { w: width, h: height } = getEmbedLink(link)!.intrinsicSize;
  const element = newEmbeddableElement({
    type: "embeddable",
    x: center.x - width / 2,
    y: center.y - height / 2,
    width,
    height,
    strokeColor: "transparent",
    backgroundColor: "transparent",
    link,
  });
  return { ...element, roundness: getDefaultRoundnessTypeForElement(element) };
};

/** The web address an embed opens in the browser, if it has a safe one. */
export const getOpenableLink = (element: NonDeletedExcalidrawElement) =>
  isIframeLikeElement(element) && element.link && isWebLink(element.link)
    ? element.link
    : null;
