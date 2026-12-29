import { StyleSheet, Text } from "react-native";

import app from "../app.json";

import { Sheet, SheetTitle } from "./HelpSheet";
import { LOGO_CREDITS } from "./systemDesign";
import { useUI } from "./theme";

/** SD04: the app, and the credits the owners of its logos ask for. */
export const AboutSheet = ({ onClose }: { onClose: () => void }) => {
  const ui = useUI();
  return (
    <Sheet onClose={onClose}>
      <SheetTitle>{app.expo.name}</SheetTitle>
      <Text style={[styles.text, { color: ui.muted }]}>
        Version {app.expo.version}. Drawn with Excalidraw's engine.
      </Text>
      <SheetTitle>Logos</SheetTitle>
      {LOGO_CREDITS.map((credit) => (
        <Text key={credit} style={[styles.text, { color: ui.muted }]}>
          {credit}
        </Text>
      ))}
    </Sheet>
  );
};

const styles = StyleSheet.create({ text: { fontSize: 16 } });
