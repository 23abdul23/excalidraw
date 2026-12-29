// E01, E02: opening `.excalidraw` files of other apps, and saving notes to them.
import { MIME_TYPES } from "@excalidraw/common";

import { Files } from "../modules/files";

import {
  OPENED_TYPES,
  parseFile,
  serializeScene,
  toBytes,
  toFileName,
} from "./excalidrawFile";

import type { Document } from "../modules/files";
import type { Scene } from "./excalidrawFile";
import type {
  FileLink,
  NotePage,
  Notes,
  NoteSession,
  StoredElement,
} from "./storage/notes";

/** what a file gave: a scene, a library (B02), or a message */
export type Opened = Awaited<ReturnType<typeof readDocument>>;

/** Android's file picker; null if the user goes back */
export const pickDocument = () => Files.open(OPENED_TYPES);

export const readDocument = async ({ uri, name }: Document) =>
  parseFile(await Files.readText(uri), name || (await Files.getName(uri)));

/**
 * A new note with the file's scene: an open file never changes a note that
 * is there. `link` is the file to save back to, if the app may write it.
 */
export const openScene = async (
  notes: Notes,
  scene: Scene,
  page: NotePage,
  link: FileLink | null,
) =>
  notes.openNote(
    await notes.createNote(
      scene.title,
      page,
      scene.elements,
      scene.files,
      link,
      scene.appState,
    ),
  );

/** a demo scene has no file link */
type Saved = Pick<NoteSession, "getFile"> &
  Partial<Pick<NoteSession, "setFileLink" | "appState">>;

const toFile = (elements: readonly StoredElement[], note: Saved) =>
  serializeScene(elements, note.getFile, note.appState).then(toBytes);

/** "Save as": a new file where the user chooses; null if the user goes back */
export const saveAs = async (
  note: Saved,
  title: string,
  elements: readonly StoredElement[],
) => {
  const bytes = await toFile(elements, note);
  const document = await Files.create(
    toFileName(title, "excalidraw"),
    MIME_TYPES.excalidraw,
  );
  if (!document) {
    return null;
  }
  await Files.write(document.uri, bytes);
  await note.setFileLink?.(document);
  return document;
};

/** Writes the note to the file it was opened from or last saved to. */
export const saveBack = async (
  note: Saved,
  link: FileLink,
  elements: readonly StoredElement[],
) => Files.write(link.uri, await toFile(elements, note));
