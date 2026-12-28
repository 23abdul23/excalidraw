import { useRef } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { watchForPen } from "./penActivity";

import type { ReactNode } from "react";

/** A button that ignores touches while the pen is down. */
export const Button = ({
  label,
  onPress,
  isSelected,
  isDisabled = false,
  children,
}: {
  /** shown if there are no children, and read by screen readers */
  label: string;
  onPress: () => void;
  /** for one of several choices */
  isSelected?: boolean;
  isDisabled?: boolean;
  children?: ReactNode;
}) => {
  const isPalm = useRef<(() => boolean) | null>(null);
  return (
    <Pressable
      accessibilityRole={isSelected === undefined ? "button" : "radio"}
      accessibilityLabel={label}
      accessibilityState={{ checked: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPressIn={() => (isPalm.current = watchForPen())}
      onPress={() => {
        // (a screen reader presses without touching)
        const isIgnored = isPalm.current?.();
        isPalm.current = null;
        if (!isIgnored) {
          onPress();
        }
      }}
      style={({ pressed }) => [
        styles.button,
        isSelected && styles.selected,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
      ]}
    >
      {children ?? <Text style={styles.text}>{label}</Text>}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 12,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#f1f0ff",
  },
  selected: { borderColor: "#6965db", backgroundColor: "#e0dfff" },
  pressed: { backgroundColor: "#c4c2ff" },
  disabled: { opacity: 0.4 },
  text: { fontSize: 16, color: "#1e1e1e" },
});
