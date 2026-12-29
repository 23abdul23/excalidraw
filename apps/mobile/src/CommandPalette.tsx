import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { Button } from "./Button";
import { t } from "./i18n";
import { useUI } from "./theme";

export type Command = { label: string; onPress: () => void };

/** the commands whose name has every typed word in it, in any case */
export const filterCommands = (commands: readonly Command[], query: string) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return commands.filter(({ label }) => {
    const name = `${label} ${t(label)}`.toLowerCase();
    return words.every((word) => name.includes(word));
  });
};

/** L05: every command, found by typing a part of its name. */
export const CommandPalette = ({
  commands,
  onClose,
}: {
  commands: readonly Command[];
  onClose: () => void;
}) => {
  const ui = useUI();
  const [query, setQuery] = useState("");
  const found = filterCommands(commands, query);
  const run = ({ onPress }: Command) => {
    onClose();
    onPress();
  };
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View style={[styles.palette, { backgroundColor: ui.bar }]}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Search for a command"
          placeholderTextColor={ui.muted}
          accessibilityLabel="Search for a command"
          onSubmitEditing={() => found[0] && run(found[0])}
          style={[styles.input, { color: ui.text, borderColor: ui.muted }]}
        />
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={styles.list}>
            {found.map((command) => (
              <Button
                key={command.label}
                label={command.label}
                onPress={() => run(command)}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  palette: {
    position: "absolute",
    top: 64,
    alignSelf: "center",
    width: 480,
    maxHeight: "70%",
    padding: 12,
    gap: 8,
    borderRadius: 12,
    elevation: 8,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  list: { gap: 4, alignItems: "stretch" },
});
