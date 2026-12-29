import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

/** whether every stroke among these has pressure; null if there's none */
export const getPressure = (
  elements: readonly NonDeletedExcalidrawElement[],
) => {
  const strokes = elements.flatMap((element) =>
    element.type === "freedraw" ? [element] : [],
  );
  return strokes.length
    ? strokes.every(
        ({ strokeOptions }) => strokeOptions?.variability === "variable",
      )
    : null;
};

/** Copies of the strokes among these, with pressure or with a constant width
 * (the website's "changeFreedrawMode"), for `NoteEditor.transform`. */
export const setPressure = (
  elements: readonly NonDeletedExcalidrawElement[],
  hasPressure: boolean,
) =>
  elements.flatMap((element) =>
    element.type === "freedraw"
      ? [
          {
            ...element,
            strokeOptions: {
              ...element.strokeOptions,
              variability: hasPressure ? "variable" : "constant",
            },
          } as NonDeletedExcalidrawElement,
        ]
      : [],
  );
