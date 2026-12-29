// E03, E04: what the file sheet exports, from the note's editor.
import { MIME_TYPES } from "@excalidraw/common";
import { isFrameLikeElement } from "@excalidraw/element";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import {
  getFileIds,
  serializeScene,
  toBytes,
  toDataURL,
  toFileName,
} from "./excalidrawFile";
import { embedSceneInPng, exportPng, exportSvg } from "./exportImage";
import { getChildIds } from "./frames";
import { decodeImage } from "./render/images";
import { withLabels } from "./selection";

import type { SkImage } from "react-native-skia";
import type { ExportOptions } from "./exportImage";
import type { NoteEditor } from "./noteEditor";
import type { Images } from "./render/images";
import type { NoteAppState, NoteSession, StoredElement } from "./storage/notes";

/** a file to save, copy or share */
export type OutFile = {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
  /** an SVG's markup, which is copied as text */
  text?: string;
};

/** what is exported: everything, or the selection with labels and what is
 * in selected frames */
export type ExportScene = {
  /** as shown, bottom to top */
  elements: readonly NonDeletedExcalidrawElement[];
  /** as saved, unknown types too */
  stored: readonly StoredElement[];
  editor: Pick<NoteEditor, "getElementsMap">;
};

export const getExportScene = (
  editor: Pick<
    NoteEditor,
    "getIds" | "getElement" | "getStored" | "getElementsMap"
  >,
  selectedIds: ReadonlySet<string> | null,
): ExportScene => {
  const shown = editor.getIds().flatMap((id) => editor.getElement(id) ?? []);
  if (!selectedIds?.size) {
    return { elements: shown, stored: editor.getStored(), editor };
  }
  const selected = withLabels(
    shown.filter(({ id }) => selectedIds.has(id)),
    (id) => editor.getElement(id),
  );
  const ids = new Set([
    ...selected.map(({ id }) => id),
    ...getChildIds(
      new Set(selected.filter(isFrameLikeElement).map(({ id }) => id)),
      shown,
    ),
  ]);
  return {
    elements: shown.filter(({ id }) => ids.has(id)),
    stored: editor.getStored().filter(({ id }) => ids.has(id)),
    editor,
  };
};

/** the images these elements show, also those not loaded yet */
const loadImages = async (
  elements: readonly StoredElement[],
  images: Images,
  getFile: NoteSession["getFile"],
) => {
  const all = new Map<string, SkImage | null>(images);
  for (const id of getFileIds(elements)) {
    if (!all.get(id)) {
      const file = await getFile(id);
      all.set(id, file && decodeImage(file));
    }
  }
  return all;
};

export const makeImage = async (
  { elements, stored, editor }: ExportScene,
  images: Images,
  getFile: NoteSession["getFile"],
  title: string,
  options: ExportOptions,
  appState?: NoteAppState,
): Promise<OutFile | null> => {
  if (!elements.length) {
    return null;
  }
  options = { ...options, paper: appState?.viewBackgroundColor };
  // (as stored: types the app doesn't show are kept in it too)
  const scene = options.hasScene
    ? await serializeScene(stored, getFile, appState)
    : null;
  if (options.format === "svg") {
    const files: Record<string, unknown> = {};
    for (const id of getFileIds(stored)) {
      const file = await getFile(id);
      if (file) {
        files[id] = { id, mimeType: file.mimeType, dataURL: toDataURL(file) };
      }
    }
    const text = await exportSvg(elements, files, options, scene);
    return {
      name: toFileName(title, "svg"),
      mimeType: MIME_TYPES.svg,
      bytes: toBytes(text),
      text,
    };
  }
  const png = await exportPng(
    elements,
    editor.getElementsMap(),
    await loadImages(stored, images, getFile),
    options,
  );
  if (!png) {
    return null;
  }
  return {
    name: toFileName(title, "png"),
    mimeType: MIME_TYPES.png,
    bytes: scene === null ? png : embedSceneInPng(png, scene),
  };
};

/** E04: the note as an `.excalidraw` file */
export const makeSceneFile = async (
  stored: readonly StoredElement[],
  getFile: NoteSession["getFile"],
  title: string,
  appState?: NoteAppState,
): Promise<OutFile> => ({
  name: toFileName(title, "excalidraw"),
  mimeType: MIME_TYPES.excalidraw,
  bytes: toBytes(await serializeScene(stored, getFile, appState)),
});
