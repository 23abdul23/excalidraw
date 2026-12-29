import { useState } from "react";

import { Files } from "../modules/files";

import { Button } from "./Button";
import { pickDocument, saveAs, saveBack } from "./fileActions";
import { makeImage, makeSceneFile } from "./exportActions";
import { reportError } from "./errors";
import { Sheet, SheetRow } from "./Sheet";

import type { Document } from "../modules/files";
import type { ExportScene, OutFile } from "./exportActions";
import type { ExportOptions } from "./exportImage";
import type { Images } from "./render/images";
import type { FileLink, NoteSession } from "./storage/notes";

/** what the file sheet needs of the note; a demo scene has no file */
export type FileNote = Pick<NoteSession, "getFile"> &
  Partial<Pick<NoteSession, "title" | "fileLink" | "setFileLink" | "appState">>;

/** chosen once per app start, as on the website per session */
let lastOptions: ExportOptions = {
  format: "png",
  hasBackground: true,
  isDark: false,
  scale: 2,
  hasScene: false,
  isSelectionOnly: false,
};

/**
 * "File": open an `.excalidraw` file as a new note (E01), save the note to a
 * file and back to it (E02), export or copy a PNG or SVG image (E03), and
 * send the image or the file to other apps (E04).
 */
export const FileSheet = ({
  note,
  getScene,
  images,
  hasSelection,
  onOpen,
  onMessage,
  onClose,
}: {
  note: FileNote;
  /** everything, or only the selection */
  getScene: (isSelectionOnly: boolean) => ExportScene;
  /** those decoded already */
  images: Images;
  hasSelection: boolean;
  /** a file to open as a new note; `canWrite` if it may be saved back */
  onOpen: (document: Document, canWrite: boolean) => void;
  onMessage: (message: string) => void;
  onClose: () => void;
}) => {
  const [link, setLink] = useState<FileLink | null>(note.fileLink ?? null);
  const [isBusy, setIsBusy] = useState(false);
  const [options, setOptions] = useState<ExportOptions>({
    ...lastOptions,
    isSelectionOnly: hasSelection && lastOptions.isSelectionOnly,
  });
  const title = note.title ?? "";
  const change = (changed: Partial<ExportOptions>) => {
    lastOptions = { ...options, ...changed };
    setOptions(lastOptions);
  };

  /** runs a task; a message it gives closes the sheet */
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
      const document = await saveAs(note, title, getScene(false).stored);
      if (!document) {
        return null;
      }
      setLink(document);
      return `Saved as ${document.name}`;
    });

  const save = (to: FileLink) =>
    run(async () => {
      try {
        await saveBack(note, to, getScene(false).stored);
      } catch (error) {
        // (the file was moved or deleted, or the app may only read it)
        console.warn(error);
        return `Can't save to ${to.name}. Use "Save as file".`;
      }
      return `Saved to ${to.name}`;
    });

  /** does something with the image; a message if there is nothing to draw */
  const withImage = (use: (file: OutFile) => Promise<string | null>) =>
    run(async () => {
      const file = await makeImage(
        getScene(options.isSelectionOnly),
        images,
        note.getFile,
        title,
        options,
        note.appState,
      );
      return file ? use(file) : "There is nothing to export";
    });

  const saveImage = () =>
    withImage(async (file) => {
      const document = await Files.create(file.name, file.mimeType);
      if (!document) {
        return null;
      }
      await Files.write(document.uri, file.bytes);
      return `Saved as ${document.name}`;
    });

  const copyImage = () =>
    withImage(async (file) => {
      // shortcut: an SVG is copied as a file, not yet as text (O08 adds the
      // text clipboard)
      await Files.copyFile(file.name, file.bytes);
      return file.text === undefined ? "Copied as PNG" : "Copied as SVG";
    });

  const share = (file: OutFile) =>
    Files.share(file.name, file.mimeType, file.bytes).then(() => null);

  const shareFile = () =>
    run(async () =>
      share(
        await makeSceneFile(
          getScene(false).stored,
          note.getFile,
          title,
          note.appState,
        ),
      ),
    );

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
        <Button label="Share file" isDisabled={isBusy} onPress={shareFile} />
      </SheetRow>
      <SheetRow label="Export image">
        {(["png", "svg"] as const).map((format) => (
          <Button
            key={format}
            label={format.toUpperCase()}
            isSelected={options.format === format}
            onPress={() => change({ format })}
          />
        ))}
        {([1, 2, 3] as const).map((scale) => (
          <Button
            key={scale}
            label={`${scale}×`}
            isSelected={options.scale === scale}
            onPress={() => change({ scale })}
          />
        ))}
      </SheetRow>
      <SheetRow>
        <Button
          label="Background"
          isSelected={options.hasBackground}
          onPress={() => change({ hasBackground: !options.hasBackground })}
        />
        <Button
          label="Dark"
          isSelected={options.isDark}
          onPress={() => change({ isDark: !options.isDark })}
        />
        <Button
          label="Embed scene"
          isSelected={options.hasScene}
          onPress={() => change({ hasScene: !options.hasScene })}
        />
        {hasSelection && (
          <Button
            label="Only selected"
            isSelected={options.isSelectionOnly}
            onPress={() =>
              change({ isSelectionOnly: !options.isSelectionOnly })
            }
          />
        )}
      </SheetRow>
      <SheetRow>
        <Button label="Save image" isDisabled={isBusy} onPress={saveImage} />
        <Button label="Copy image" isDisabled={isBusy} onPress={copyImage} />
        <Button
          label="Share image"
          isDisabled={isBusy}
          onPress={() => withImage(share)}
        />
      </SheetRow>
    </Sheet>
  );
};
