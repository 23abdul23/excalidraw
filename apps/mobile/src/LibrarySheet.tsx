import { useContext, useEffect, useMemo, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { Canvas, Picture, Skia } from "react-native-skia";

import { arrayToMap, MIME_TYPES, THEME } from "@excalidraw/common";

import { Files } from "../modules/files";

import { Button } from "./Button";
import { getUnion } from "./bands";
import { reportError } from "./errors";
import { pickDocument, readDocument } from "./fileActions";
import {
  getShownElements,
  importLibrary,
  moveItem,
  serializeLibrary,
  toAddedMessage,
  toLibraryItem,
} from "./library";
import { toPageItem } from "./render/drawElement";
import { toBytes } from "./excalidrawFile";
import { Sheet, SheetRow } from "./Sheet";
import { ThemeContext, useUI } from "./theme";

import type { LibraryStore } from "./library";
import type { Images } from "./render/images";
import type { LibraryItem, StoredElement } from "./storage/notes";

const PREVIEW = 96;
/** the website's public libraries */
const LIBRARIES_URL = "https://libraries.excalidraw.com";

/** the item drawn to fit a square, as the website's previews */
const usePreview = (item: LibraryItem, images: Images) => {
  const theme = useContext(ThemeContext);
  return useMemo(() => {
    const elements = getShownElements(item);
    const map = arrayToMap(elements);
    const items = elements.map((element) =>
      toPageItem(element, map, images, theme),
    );
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(
      Skia.XYWHRect(0, 0, PREVIEW, PREVIEW),
    );
    if (items.length) {
      const { left, top, right, bottom } = items
        .map(({ bounds }) => bounds)
        .reduce(getUnion);
      const scale = Math.min(
        (PREVIEW - 8) / Math.max(right - left, 1),
        (PREVIEW - 8) / Math.max(bottom - top, 1),
      );
      canvas.translate(PREVIEW / 2, PREVIEW / 2);
      canvas.scale(scale, scale);
      canvas.translate(-(left + right) / 2, -(top + bottom) / 2);
      for (const { picture } of items) {
        canvas.drawPicture(picture);
      }
    }
    return recorder.finishRecordingAsPicture();
  }, [item, images, theme]);
};

const ItemPreview = ({
  item,
  images,
  label,
  onPlace,
}: {
  item: LibraryItem;
  images: Images;
  label: string;
  onPlace: () => void;
}) => {
  const picture = usePreview(item, images);
  return (
    <Button label={label} onPress={onPlace}>
      <Canvas style={styles.preview}>
        <Picture picture={picture} />
      </Canvas>
    </Button>
  );
};

/**
 * B01-B03: the personal library of this device. A tap places an item in the
 * middle of the view; arrows move it, "Delete" removes it. Import and export
 * `.excalidrawlib` files; the public libraries open in the browser.
 */
export const LibrarySheet = ({
  store,
  images,
  getSelection,
  onPlace,
  onMessage,
  onClose,
}: {
  store: LibraryStore;
  images: Images;
  /** what is selected, as saved; empty without a selection */
  getSelection: () => readonly StoredElement[];
  onPlace: (item: LibraryItem) => void;
  onMessage: (message: string) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [items, setItems] = useState<LibraryItem[] | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    store.getLibrary().then(setItems, reportError);
  }, [store]);

  const run = async (task: () => Promise<string | null>) => {
    setIsBusy(true);
    try {
      const message = await task();
      if (message) {
        onMessage(message);
      }
    } catch (error) {
      reportError(error);
    } finally {
      setIsBusy(false);
    }
  };

  /** saved before it is shown, so that what is shown is kept */
  const save = (next: LibraryItem[]) =>
    run(async () => {
      await store.saveLibrary(next);
      setItems(next);
      return null;
    });

  const selection = getSelection();
  const addSelection = () =>
    items && save([toLibraryItem(selection), ...items]);

  const importFile = () =>
    run(async () => {
      const document = await pickDocument();
      if (!document) {
        return null;
      }
      const opened = await readDocument(document);
      if ("error" in opened) {
        return opened.error;
      }
      if (opened.kind !== "library") {
        return 'This is a drawing: open it with "Open a file"';
      }
      const count = await importLibrary(store, opened.data);
      setItems(await store.getLibrary());
      return toAddedMessage(count);
    });

  const exportFile = (isShared: boolean) =>
    run(async () => {
      const bytes = toBytes(serializeLibrary(items ?? []));
      const name = "library.excalidrawlib";
      if (isShared) {
        await Files.share(name, MIME_TYPES.excalidrawlib, bytes);
        return null;
      }
      const document = await Files.create(name, MIME_TYPES.excalidrawlib);
      if (!document) {
        return null;
      }
      await Files.write(document.uri, bytes);
      return `Saved as ${document.name}`;
    });

  return (
    <Sheet title="Library" onClose={onClose}>
      <SheetRow>
        <Button
          label="Add selection"
          isDisabled={!selection.length || !items || isBusy}
          onPress={addSelection}
        />
        <Button label="Import" isDisabled={isBusy} onPress={importFile} />
        <Button
          label="Save as file"
          isDisabled={!items?.length || isBusy}
          onPress={() => exportFile(false)}
        />
        <Button
          label="Share"
          isDisabled={!items?.length || isBusy}
          onPress={() => exportFile(true)}
        />
        <Button
          label="Browse libraries"
          onPress={() =>
            Linking.openURL(
              `${LIBRARIES_URL}/?theme=${
                theme === THEME.DARK ? "dark" : "light"
              }&sort=default`,
            ).catch(reportError)
          }
        />
      </SheetRow>
      {items?.length === 0 && (
        <Text style={[styles.hint, { color: ui.muted }]}>
          Select something and tap "Add selection", or import a library. A
          library downloaded in the browser is imported with "Import", or by
          sharing it to this app.
        </Text>
      )}
      <View style={styles.grid}>
        {items?.map((item, i) => (
          <View key={item.id} style={styles.item}>
            <ItemPreview
              item={item}
              images={images}
              label={`Place item ${i + 1}${
                typeof item.name === "string" ? `, ${item.name}` : ""
              }`}
              onPlace={() => {
                onPlace(item);
                onClose();
              }}
            />
            <View style={styles.row}>
              <Button
                label={`Move item ${i + 1} back`}
                isDisabled={i === 0 || isBusy}
                onPress={() => save(moveItem(items, item.id, -1))}
              >
                <Text style={{ color: ui.text }}>‹</Text>
              </Button>
              <Button
                label={`Delete item ${i + 1}`}
                isDisabled={isBusy}
                onPress={() =>
                  save(items.filter((other) => other.id !== item.id))
                }
              >
                <Text style={{ color: ui.text }}>✕</Text>
              </Button>
              <Button
                label={`Move item ${i + 1} forward`}
                isDisabled={i === items.length - 1 || isBusy}
                onPress={() => save(moveItem(items, item.id, 1))}
              >
                <Text style={{ color: ui.text }}>›</Text>
              </Button>
            </View>
          </View>
        ))}
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  preview: { width: PREVIEW, height: PREVIEW },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  item: { alignItems: "center", gap: 4 },
  row: { flexDirection: "row", gap: 2 },
  hint: { fontSize: 16, maxWidth: 520, textAlign: "center" },
});
