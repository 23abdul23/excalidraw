// L03: the website's search (components/SearchMenu): text and frame names.
import { getFrameLikeTitle, isFrameLikeElement } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

export type SearchMatch = {
  id: string;
  /** the words around the first match */
  preview: string;
  isFrame: boolean;
};

const PREVIEW = 24;

const getPreview = (text: string, at: number, length: number) => {
  const start = Math.max(0, at - PREVIEW);
  const end = Math.min(text.length, at + length + PREVIEW);
  return `${start > 0 ? "…" : ""}${text
    .slice(start, end)
    .replace(/\s+/g, " ")}${end < text.length ? "…" : ""}`;
};

/** Frames, then texts (labels too), top to bottom, whose text has the query
 * in it, in any case. */
export const search = (
  elements: readonly NonDeletedExcalidrawElement[],
  query: string,
): SearchMatch[] => {
  const wanted = query.trim().toLowerCase();
  if (!wanted) {
    return [];
  }
  const find = (isFrame: boolean) =>
    elements
      .flatMap((element) => {
        const text = isFrame
          ? isFrameLikeElement(element)
            ? getFrameLikeTitle(element)
            : null
          : element.type === "text"
          ? element.originalText
          : null;
        const at = text?.toLowerCase().indexOf(wanted) ?? -1;
        return text && at >= 0
          ? [
              {
                element,
                match: {
                  id: element.id,
                  preview: getPreview(text, at, wanted.length),
                  isFrame,
                },
              },
            ]
          : [];
      })
      .sort((a, b) => a.element.y - b.element.y)
      .map(({ match }) => match);
  return [...find(true), ...find(false)];
};
