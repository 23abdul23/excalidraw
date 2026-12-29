import { useState } from "react";

import { Button } from "./Button";
import { pickDocument, saveAs, saveBack } from "./fileActions";
import { reportError } from "./errors";
import { Sheet, SheetRow } from "./Sheet";

import type { Document } from "../modules/files";
import type { FileLink, NoteSession, StoredElement } from "./storage/notes";

/** what the file sheet needs of the note; a demo scene has no file */
export type FileNote = Pick<NoteSession, "getFile"> &
  Partial<Pick<NoteSession, "title" | "fileLink" | "setFileLink" | "appState">>;

/**
 * "File": open an `.excalidraw` file as a new note (E01), save the note to a
 * file, and save it back to that file (E02).
 */
export const FileSheet = ({
  note,
  getElements,
  onOpen,
  onMessage,
  onClose,
}: {
  note: FileNote;
  /** as saved, bottom to top */
  getElements: () => readonly StoredElement[];
  /** a file to open as a new note; `canWrite` if it may be saved back */
  onOpen: (document: Document, canWrite: boolean) => void;
  onMessage: (message: string) => void;
  onClose: () => void;
}) => {
  const [link, setLink] = useState<FileLink | null>(note.fileLink ?? null);
  const [isBusy, setIsBusy] = useState(false);

  const run = async (task: () => Promise<string | null>) => {
    setIsBusy(true);
    try {
      const message = await task();
      if (message) {
        onMessage(message);
        onClose();
      }
    } catch (error) {
      reportError(error);
    } finally {
      setIsBusy(false);
    }
  };

  const open = () =>
    run(async () => {
      const document = await pickDocument();
      if (document) {
        onClose();
        onOpen(document, true);
      }
      return null;
    });

  const saveToNew = () =>
    run(async () => {
      const document = await saveAs(note, note.title ?? "", getElements());
      if (!document) {
        return null;
      }
      setLink(document);
      return `Saved as ${document.name}`;
    });

  const save = (to: FileLink) =>
    run(async () => {
      try {
        await saveBack(note, to, getElements());
      } catch (error) {
        // (the file was moved or deleted, or the app may only read it)
        console.warn(error);
        return `Can't save to ${to.name}. Use "Save as file".`;
      }
      return `Saved to ${to.name}`;
    });

  return (
    <Sheet title="File" onClose={onClose}>
      <SheetRow>
        <Button label="Open a file" isDisabled={isBusy} onPress={open} />
        <Button label="Save as file" isDisabled={isBusy} onPress={saveToNew} />
        {link && (
          <Button
            label={`Save to ${link.name}`}
            isDisabled={isBusy}
            onPress={() => save(link)}
          />
        )}
      </SheetRow>
    </Sheet>
  );
};
