import { Pressable, StyleSheet, View } from "react-native";

import { Button } from "./Button";
import { useUI } from "./theme";

export type MenuItem = { label: string; onPress: () => void };

const WIDTH = 200;
const ITEM_HEIGHT = 56;

/**
 * The menu of a long press, at a point of the page view (in dp). A touch
 * anywhere else closes it.
 */
export const ContextMenu = ({
  at,
  view,
  items,
  onClose,
}: {
  at: { x: number; y: number };
  view: { width: number; height: number };
  items: MenuItem[];
  onClose: () => void;
}) => {
  const ui = useUI();
  const height = items.length * ITEM_HEIGHT + 16;
  // beside the finger, on the screen
  const left = Math.max(8, Math.min(at.x + 16, view.width - WIDTH - 8));
  const top = Math.max(8, Math.min(at.y, view.height - height - 8));
  return (
    <>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="Close the menu"
      />
      <View
        style={[styles.menu, { left, top, backgroundColor: ui.bar }]}
        accessibilityRole="menu"
      >
        {items.map(({ label, onPress }) => (
          <Button
            key={label}
            label={label}
            onPress={() => {
              onClose();
              onPress();
            }}
          />
        ))}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  menu: {
    position: "absolute",
    width: WIDTH,
    gap: 8,
    padding: 8,
    borderRadius: 12,
    elevation: 6,
  },
});
