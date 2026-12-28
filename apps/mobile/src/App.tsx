import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";

import { Button } from "./Button";
import { getDemoName, openDemo } from "./demo";
import { Editor } from "./Editor";
import { logError } from "./errors";
import { PAGE_WIDTH } from "./pageCache";
import { loadFonts } from "./render/loadFonts";
import { getNotes } from "./storage/getNotes";
import { openLastNote } from "./storage/lastNote";

import type { NoteSession } from "./storage/notes";

/** before any text is drawn or measured */
let fonts: Promise<void> | null = null;
const getFonts = () => {
  fonts ??= loadFonts().catch((error) => {
    fonts = null;
    throw error;
  });
  return fonts;
};

const load = async () => {
  await getFonts();
  return openLastNote(await getNotes(), {
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
  });
};

type Demo = { scene: ReturnType<typeof openDemo>; key: number };

export const App = () => {
  const [note, setNote] = useState<NoteSession | null>(null);
  const [demo, setDemo] = useState<Demo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = () => {
    setError(null);
    load().then(setNote, (reason) => setError(logError(reason)));
  };

  // a link to a demo shows it instead of the notes, which stay untouched
  useEffect(() => {
    const showDemo = (url?: string | null) => {
      const name = getDemoName(url);
      if (name) {
        getFonts().then(
          () => setDemo({ scene: openDemo(name), key: Date.now() }),
          (reason) => setError(logError(reason)),
        );
      }
      return name;
    };
    Linking.getInitialURL().then(
      (url) => showDemo(url) || open(),
      (reason) => {
        logError(reason);
        open();
      },
    );
    const subscription = Linking.addEventListener("url", ({ url }) =>
      showDemo(url),
    );
    return () => subscription.remove();
  }, []);

  if (demo) {
    return <Editor key={demo.key} note={demo.scene} />;
  }
  // nothing to write on until what's written can be saved
  if (note) {
    return <Editor note={note} />;
  }
  return (
    <View style={styles.message}>
      {error === null ? (
        <Text style={styles.text}>Opening your notes…</Text>
      ) : (
        <>
          <Text style={styles.title} accessibilityRole="alert">
            Your notes can't be opened
          </Text>
          <Text style={styles.text}>
            Don't uninstall the app or clear its data: that would delete them.
            Please send a photo of this.
          </Text>
          <Text style={styles.details} numberOfLines={12}>
            {error}
          </Text>
          <Button label="Try again" onPress={open} />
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
    backgroundColor: "#ffffff",
  },
  title: { fontSize: 24, fontWeight: "bold", color: "#c92a2a" },
  text: { fontSize: 18, color: "#1e1e1e" },
  details: { fontSize: 14, color: "#495057" },
});
