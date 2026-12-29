// E01, E02: `.excalidraw` files, in the website's format (`serializeAsJSON`
// in packages/excalidraw/data/json.ts, which needs the browser, so it is
// mirrored here). Elements stay as they are in the file, also of types the
// app doesn't know.
import {
  COLOR_PALETTE,
  DEFAULT_GRID_SIZE,
  DEFAULT_GRID_STEP,
  EXPORT_DATA_TYPES,
  MIME_TYPES,
  VERSIONS,
} from "@excalidraw/common";

import type { NoteAppState, StoredElement, StoredFile } from "./storage/notes";

/** what the app writes as the file's `source` (the website writes its address) */
export const EXPORT_SOURCE = "excalli-android";

/** what the file picker offers: many apps call `.excalidraw` files "binary" */
export const OPENED_TYPES = [
  MIME_TYPES.excalidraw,
  MIME_TYPES.excalidrawlib,
  MIME_TYPES.json,
  "application/octet-stream",
  "text/plain",
];

export type Scene = {
  title: string;
  elements: readonly StoredElement[];
  files: [string, StoredFile][];
  /** the file's appState keys that a note keeps */
  appState: NoteAppState;
};

const CHUNK = 0x8000;

export const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

export const fromBase64 = (base64: string) =>
  Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));

/** a data URL's type and bytes, or null if it is none */
export const fromDataURL = (dataURL: unknown): StoredFile | null => {
  const match =
    typeof dataURL === "string" &&
    /^data:([^;,]*)(?:;[^,]*)?;base64,(.*)$/s.exec(dataURL);
  if (!match) {
    return null;
  }
  try {
    return { mimeType: match[1], bytes: fromBase64(match[2]) };
  } catch {
    return null;
  }
};

export const toDataURL = ({ mimeType, bytes }: StoredFile) =>
  `data:${mimeType};base64,${toBase64(bytes)}`;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** the file name without `.excalidraw` (or another extension) */
export const toTitle = (name: string) =>
  name.replace(/\.(excalidraw|excalidrawlib|json|png|svg)$/i, "").trim();

/**
 * The scene of an `.excalidraw` file (the website's `isValidExcalidrawData`),
 * a library (`.excalidrawlib`, for B02), or a message. The elements are kept
 * as they are, unknown types included; images that can't be read are left
 * out (their elements show as missing images, as on the website).
 */
export const parseFile = (
  text: string,
  name: string,
):
  | ({ kind: "scene" } & Scene)
  | { kind: "library"; data: Record<string, unknown> }
  | { error: string } => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "This isn't an Excalidraw file" };
  }
  if (isObject(data) && data.type === EXPORT_DATA_TYPES.excalidrawLibrary) {
    return { kind: "library", data };
  }
  if (
    !isObject(data) ||
    data.type !== EXPORT_DATA_TYPES.excalidraw ||
    (data.elements !== undefined && !Array.isArray(data.elements))
  ) {
    return { error: "This isn't an Excalidraw file" };
  }
  const elements = ((data.elements ?? []) as unknown[]).filter(isObject);
  const files: [string, StoredFile][] = Object.entries(
    isObject(data.files) ? data.files : {},
  ).flatMap(([id, file]) => {
    const stored = isObject(file) && fromDataURL(file.dataURL);
    return stored
      ? [
          [
            typeof file.id === "string" ? file.id : id,
            {
              mimeType:
                typeof file.mimeType === "string"
                  ? file.mimeType
                  : stored.mimeType,
              bytes: stored.bytes,
            },
          ],
        ]
      : [];
  });
  const appState = isObject(data.appState) ? data.appState : {};
  return {
    kind: "scene",
    title: toTitle(name),
    elements,
    files,
    appState:
      typeof appState.viewBackgroundColor === "string"
        ? { viewBackgroundColor: appState.viewBackgroundColor }
        : {},
  };
};

/** the ids of the images that these elements show */
export const getFileIds = (elements: readonly StoredElement[]) => [
  ...new Set(
    elements.flatMap(({ type, fileId, isDeleted }) =>
      type === "image" && !isDeleted && typeof fileId === "string"
        ? [fileId]
        : [],
    ),
  ),
];

/**
 * An `.excalidraw` file of these elements (deleted ones left out, as what
 * was erased shouldn't go to others) and the images they show, as the
 * website's `serializeAsJSON(…, "local")` writes it.
 */
export const serializeScene = async (
  elements: readonly StoredElement[],
  getFile: (id: string) => Promise<StoredFile | null>,
  appState: NoteAppState = {},
) => {
  const shown = elements.filter(({ isDeleted }) => !isDeleted);
  const files: Record<string, unknown> = {};
  for (const id of getFileIds(shown)) {
    const file = await getFile(id);
    if (file) {
      files[id] = {
        mimeType: file.mimeType,
        id,
        dataURL: toDataURL(file),
        created: Date.now(),
      };
    }
  }
  return JSON.stringify(
    {
      type: EXPORT_DATA_TYPES.excalidraw,
      version: VERSIONS.excalidraw,
      source: EXPORT_SOURCE,
      elements: shown,
      // (the website's defaults of what it exports: `cleanAppStateForExport`)
      appState: {
        gridSize: DEFAULT_GRID_SIZE,
        gridStep: DEFAULT_GRID_STEP,
        gridModeEnabled: false,
        viewBackgroundColor:
          appState.viewBackgroundColor ?? COLOR_PALETTE.white,
        lockedMultiSelections: {},
      },
      files,
    },
    null,
    2,
  );
};

/** UTF-8, as the website writes its files */
export const toBytes = (text: string) => new TextEncoder().encode(text);

/** a file name for a note's title */
export const toFileName = (title: string, extension: string) =>
  `${title.replace(/[\\/:*?"<>|\s]+/g, " ").trim() || "Drawing"}.${extension}`;
