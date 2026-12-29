// O08: copy, cut and paste through the system clipboard, in the website's
// "excalidraw/clipboard" JSON, so that the website and this app paste each
// other's elements. Other text is pasted as a text element.
import { arrayToMap, EXPORT_DATA_TYPES } from "@excalidraw/common";
import {
  duplicateElements,
  getCommonBounds,
  getContainingFrame,
  isInitializedImageElement,
  Scene,
} from "@excalidraw/element";

import { restoreElement } from "excalidraw-restore";

import type {
  ElementsMap,
  ExcalidrawElement,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";
import type { StoredFile } from "./storage/notes";

/**
 * Images go along only up to this size in all (as base64): Android refuses
 * a clipboard much over 1 MB. Without them, a paste here still shows the
 * picture, as files stay stored.
 */
export const MAX_CLIPBOARD_FILES = 512 * 1024;

type ClipboardFile = {
  id: string;
  mimeType: string;
  dataURL: string;
  created: number;
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};

/** The selection with its labels and frames' contents, as the website copies it. */
export const getCopied = (
  elements: readonly NonDeletedExcalidrawElement[],
  selectedIds: ReadonlySet<string>,
) =>
  new Scene(elements, { skipValidation: true }).getSelectedElements({
    selectedElementIds: Object.fromEntries(
      [...selectedIds].map((id) => [id, true as const]),
    ),
    includeBoundTextElement: true,
    includeElementsInFrames: true,
  }) as NonDeletedExcalidrawElement[];

/** the ids of the pictures these elements show */
export const getFileIds = (elements: readonly ExcalidrawElement[]) => [
  ...new Set(elements.filter(isInitializedImageElement).map((e) => e.fileId)),
];

/**
 * The website's clipboard JSON of these elements; what is in a frame that
 * isn't copied comes out of it. `files` are the pictures that fit.
 */
export const toClipboardText = (
  copied: readonly NonDeletedExcalidrawElement[],
  files: ReadonlyMap<string, StoredFile>,
) => {
  const map = arrayToMap(copied) as unknown as ElementsMap;
  const ids = new Set(copied.map(({ id }) => id));
  let size = 0;
  const clipboardFiles: Record<string, ClipboardFile> = {};
  for (const [id, { mimeType, bytes }] of files) {
    const dataURL = `data:${mimeType};base64,${toBase64(bytes)}`;
    size += dataURL.length;
    if (size > MAX_CLIPBOARD_FILES) {
      break;
    }
    clipboardFiles[id] = { id, mimeType, dataURL, created: Date.now() };
  }
  return JSON.stringify({
    type: EXPORT_DATA_TYPES.excalidrawClipboard,
    elements: copied.map((element) => {
      const frame = getContainingFrame(element, map);
      return element.frameId && (!frame || !ids.has(frame.id))
        ? { ...element, frameId: null }
        : element;
    }),
    files: clipboardFiles,
  });
};

export type Pasted =
  | {
      elements: ExcalidrawElement[];
      files: [string, StoredFile][];
    }
  | { text: string };

/** What clipboard text holds: the website's elements, or other text. */
export const parseClipboardText = (text: string): Pasted => {
  try {
    const data = JSON.parse(text);
    if (
      data?.type === EXPORT_DATA_TYPES.excalidrawClipboard &&
      Array.isArray(data.elements)
    ) {
      const files = Object.values(
        (data.files ?? {}) as Record<string, ClipboardFile>,
      ).flatMap(({ id, mimeType, dataURL }): [string, StoredFile][] => {
        const base64 = typeof dataURL === "string" && dataURL.split(",")[1];
        return id && mimeType && base64
          ? [
              [
                id,
                {
                  mimeType,
                  bytes: Uint8Array.from(atob(base64), (char) =>
                    char.charCodeAt(0),
                  ),
                },
              ],
            ]
          : [];
      });
      return { elements: data.elements, files };
    }
  } catch {
    // (not JSON: text)
  }
  return { text };
};

/**
 * Pasted elements as new ones (new ids and groups, bindings and frames kept
 * among them), centred on a point. Those of types the app doesn't know, or
 * broken, can't be placed: they are counted in `skipped`.
 */
export const placePasted = (
  pasted: readonly ExcalidrawElement[],
  at: { x: number; y: number },
) => {
  const map = arrayToMap(pasted) as unknown as ElementsMap;
  const restored = pasted.flatMap((element) => {
    const each = !element.isDeleted && restoreElement(element, map, null);
    return each ? [each] : [];
  });
  const { duplicatedElements } = duplicateElements({
    type: "everything",
    elements: restored,
    randomizeSeed: true,
  });
  if (!duplicatedElements.length) {
    return { added: [], skipped: pasted.length };
  }
  const [minX, minY, maxX, maxY] = getCommonBounds(duplicatedElements);
  const dx = at.x - (minX + maxX) / 2;
  const dy = at.y - (minY + maxY) / 2;
  return {
    added: duplicatedElements.map((element) => ({
      ...element,
      x: element.x + dx,
      y: element.y + dy,
    })) as NonDeletedExcalidrawElement[],
    skipped:
      pasted.filter(({ isDeleted }) => !isDeleted).length - restored.length,
  };
};
