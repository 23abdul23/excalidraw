import { useEffect, useState } from "react";
import { Linking, StyleSheet, Text, useColorScheme, View } from "react-native";

import { THEME } from "@excalidraw/common";

import { Button } from "./Button";
import { getDemo, openDemo } from "./demo";
import { Editor } from "./Editor";
import { logError } from "./errors";
import { PAGE_WIDTH } from "./pageCache";
import { loadFonts } from "./render/loadFonts";
import { getUI, ThemeContext } from "./theme";
import { getNotes } from "./storage/getNotes";
import { openLastNote } from "./storage/lastNote";
import { loadSettings } from "./settings";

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

const load = async () => {
  await getFonts();
  const notes = await getNotes();
  const note = await openLastNote(notes, {
    x: 0,
    y: 0,
    width: PAGE_WIDTH,
  });
  return { note, notes, settings: await loadSettings(notes) };
};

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

  const open = () => {
    setError(null);
    load().then(setOpened, (reason) => setError(logError(reason)));
  };

  // a link to a demo shows it instead of the notes, which stay untouched
  useEffect(() => {
    const showDemo = (url?: string | null) => {
      const link = getDemo(url);
      if (link) {
        getFonts().then(
          () =>
            setDemo({
              scene: openDemo(link),
              theme: link.theme,
              tool: link.tool,
              key: Date.now(),
            }),
          (reason) => setError(logError(reason)),
        );
      }
      return link;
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

  if (demo || note) {
    return (
      <ThemeContext.Provider value={theme}>
        {demo ? (
          <Editor
            key={demo.key}
            note={demo.scene}
            startTool={demo.tool ?? "pen"}
          />
        ) : (
          // nothing to write on until what's written can be saved
          opened && (
            <Editor
              note={opened.note}
              settings={opened.settings}
              settingsStore={opened.notes}
            />
          )
        )}
      </ThemeContext.Provider>
    );
  }
  return (
    <View style={[styles.message, { backgroundColor: ui.bar }]}>
      {error === null ? (
        <Text style={[styles.text, { color: ui.text }]}>
          Opening your notes…
        </Text>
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
});
