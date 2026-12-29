import { StyleSheet, Text, View } from "react-native";

import { Button } from "./Button";
import { setEyedropper } from "./eyedropper";
import { useUI } from "./theme";

/** S04: what to do while a colour is picked from the page, and a way out. */
export const EyedropperBar = () => {
  const ui = useUI();
  return (
    <View
      style={[styles.bar, { backgroundColor: ui.bar }]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.text, { color: ui.text }]}>
        Touch a colour on the page, and lift
      </Text>
      <Button label="Cancel" onPress={() => setEyedropper(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 16,
    padding: 8,
    borderRadius: 12,
    elevation: 4,
  },
  text: { fontSize: 16 },
});
