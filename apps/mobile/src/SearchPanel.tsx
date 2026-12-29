import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "./Button";
import { useUI } from "./theme";

import type { SearchMatch } from "./search";

/** L03: a search field over the page; a tap on a result shows it. */
export const SearchPanel = ({
  onSearch,
  onPick,
  onClose,
}: {
  onSearch: (query: string) => SearchMatch[];
  onPick: (id: string) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  const [query, setQuery] = useState("");
  const matches = onSearch(query);
  return (
    <View
      style={[styles.panel, { backgroundColor: ui.bar }]}
      accessibilityLabel="Search"
    >
      <View style={styles.row}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Search the canvas"
          placeholderTextColor={ui.muted}
          accessibilityLabel="Search the canvas"
          style={[styles.input, { color: ui.text, borderColor: ui.muted }]}
        />
        <Button label="Close" onPress={onClose} />
      </View>
      {query.trim() !== "" && (
        <Text style={[styles.count, { color: ui.muted }]}>
          {matches.length === 1 ? "1 result" : `${matches.length} results`}
        </Text>
      )}
      <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
        {matches.map(({ id, preview, isFrame }) => (
          <Button
            key={id}
            label={`${isFrame ? "Frame " : ""}${preview}`}
            onPress={() => onPick(id)}
          >
            <Text
              style={[styles.result, { color: ui.text }]}
              numberOfLines={1}
            >
              {isFrame ? `Frame: ${preview}` : preview}
            </Text>
          </Button>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
    width: 420,
    maxHeight: "60%",
    padding: 12,
    gap: 8,
    borderRadius: 12,
    elevation: 6,
  },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  count: { fontSize: 14 },
  results: { flexGrow: 0 },
  result: { fontSize: 16, alignSelf: "stretch" },
});
