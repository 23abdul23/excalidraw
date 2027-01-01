import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from "react-native";

import { THEME } from "@excalidraw/common";

import { Files } from "../modules/files";

import { Button } from "./Button";
import { getDemo, makeMermaidDemo, openDemo } from "./demo";
import { Editor } from "./Editor";
import { logError } from "./errors";
import { PAGE_WIDTH } from "./pageCache";
import { loadFonts } from "./render/loadFonts";
import { getUI, ThemeContext } from "./theme";
import { getNotes } from "./storage/getNotes";
import { openLastNote } from "./storage/lastNote";
import { loadSettings } from "./settings";
import { openScene, readDocument } from "./fileActions";
import { importLibrary, toAddedMessage } from "./library";

import type { Document } from "../modules/files";

import type { Theme } from "./theme";

/** before any text is drawn or measured */
let fonts: Promise<void> | null = null;
const getFonts = () => {
  fonts ??= loadFonts().catch((error) => {
    fonts = null;
    throw error;
  });
  return fonts;
};

const PAGE = { x: 0, y: 0, width: PAGE_WIDTH };

const load = async () => {
  await getFonts();
  const notes = await getNotes();
  const note = await openLastNote(notes, PAGE);
  return { note, notes, settings: await loadSettings(notes) };
};

/** a file of another app: "Open with", or a share to the app */
const isFileLink = (url?: string | null): url is string =>
  !!url && /^(content|file):/.test(url);

type DemoScene = {
  scene: ReturnType<typeof openDemo>;
  theme: Theme | null;
  tool: "select" | null;
  key: number;
};

export const App = () => {
  const [opened, setOpened] = useState<Awaited<ReturnType<typeof load>> | null>(
    null,
  );
  const note = opened?.note;
  const [demo, setDemo] = useState<DemoScene | null>(null);
  const systemTheme = useColorScheme() === "dark" ? THEME.DARK : THEME.LIGHT;
  const theme = demo?.theme ?? systemTheme;
  const ui = getUI(theme);
  const [error, setError] = useState<string | null>(null);
  /** about a file that couldn't be opened */
  const [message, setMessage] = useState<string | null>(null);

  const open = () => {
    setError(null);
    load().then(setOpened, (reason) => setError(logError(reason)));
  };

  /** E01: the file's scene as a new note; the open note stays as it is */
  const openFile = async (document: Document, canWrite: boolean) => {
    setMessage(null);
    try {
      await getFonts();
      const opened = await readDocument(document);
      if ("error" in opened) {
        setMessage(opened.error);
        return false;
      }
      const notes = await getNotes();
      if (opened.kind === "library") {
        // B02: into the library; the note stays open
        setMessage(toAddedMessage(await importLibrary(notes, opened.data)));
        return false;
      }
      const session = await openScene(
        notes,
        opened,
        PAGE,
        canWrite ? document : null,
      );
      setDemo(null);
      setOpened({ note: session, notes, settings: await loadSettings(notes) });
      return true;
    } catch (reason) {
      logError(reason);
      setMessage("This file can't be opened");
      return false;
    }
  };
  const openLink = (url: string) => openFile({ uri: url, name: "" }, false);

  // a link to a demo shows it instead of the notes, which stay untouched
  useEffect(() => {
    const showDemo = (url?: string | null) => {
      const link = getDemo(url);
      if (link) {
        getFonts()
          .then(() => (link.name === "mermaid" ? makeMermaidDemo() : []))
          .then(
            (made) =>
              setDemo({
                scene: openDemo(link, made),
                theme: link.theme,
                tool: link.tool,
                key: Date.now(),
              }),
            (reason) => setError(logError(reason)),
          );
      }
      return link;
    };
    Promise.all([Linking.getInitialURL(), Files.getShared()]).then(
      async ([url, shared]) => {
        const file = isFileLink(url) ? url : shared;
        if (!showDemo(url) && !(file && (await openLink(file)))) {
          open();
        }
      },
      (reason) => {
        logError(reason);
        open();
      },
    );
    const subscription = Linking.addEventListener("url", ({ url }) =>
      isFileLink(url) ? openLink(url) : showDemo(url),
    );
    const shares = Files.addListener("onShared", ({ uri }) => openLink(uri));
    return () => {
      subscription.remove();
      shares.remove();
    };
  }, []);

  if (demo || note) {
    return (
      <ThemeContext.Provider value={theme}>
        {demo ? (
          <Editor
            key={demo.key}
            note={demo.scene}
            startTool={demo.tool ?? "pen"}
            onOpenFile={openFile}
          />
        ) : (
          // nothing to write on until what's written can be saved
          opened && (
            <Editor
              key={opened.note.id}
              note={opened.note}
              settings={opened.settings}
              settingsStore={opened.notes}
              libraryStore={opened.notes}
              onOpenFile={openFile}
            />
          )
        )}
        {message && (
          <Text
            style={[
              styles.fileMessage,
              { color: ui.text, backgroundColor: ui.notice },
            ]}
            accessibilityRole="alert"
            onPress={() => setMessage(null)}
          >
            {message}
          </Text>
        )}
      </ThemeContext.Provider>
    );
  }
  return (
    <View style={[styles.message, { backgroundColor: ui.bar }]}>
      {error === null ? (
        <>
          <ActivityIndicator size="large" color={ui.accent} />
          <Text style={[styles.text, { color: ui.text }]}>
            Opening your notes…
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.title} accessibilityRole="alert">
            Your notes can't be opened
          </Text>
          <Text style={[styles.text, { color: ui.text }]}>
            Don't uninstall the app or clear its data: that would delete them.
            Please send a photo of this.
          </Text>
          <Text
            style={[styles.details, { color: ui.muted }]}
            numberOfLines={12}
          >
            {error}
          </Text>
          <ThemeContext.Provider value={theme}>
            <Button label="Try again" onPress={open} />
          </ThemeContext.Provider>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  message: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    padding: 48,
  },
  title: { fontSize: 24, fontWeight: "bold", color: "#c92a2a" },
  text: { fontSize: 18 },
  details: { fontSize: 14 },
  // (over the note; a tap closes it)
  fileMessage: {
    position: "absolute",
    bottom: 96,
    alignSelf: "center",
    padding: 16,
    borderRadius: 8,
    fontSize: 18,
  },
});
