import { useRef } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { t } from "./i18n";
import { watchForPen } from "./penActivity";
import { RADIUS, useUI } from "./theme";

import type { ReactNode } from "react";

/** A button that ignores touches while the pen is down. */
export const Button = ({
  label,
  onPress,
  onLongPress,
  isSelected,
  isDisabled = false,
  isFlat = false,
  children,
}: {
  /** shown if there are no children, and read by screen readers */
  label: string;
  onPress: () => void;
  /** S03: as for onPress, the pen's palm is ignored */
  onLongPress?: () => void;
  /** for one of several choices */
  isSelected?: boolean;
  isDisabled?: boolean;
  /** in a bar over the page: no box until it is chosen or pressed */
  isFlat?: boolean;
  children?: ReactNode;
}) => {
  const isPalm = useRef<(() => boolean) | null>(null);
  // V14: in Android's language, where the website has the text
  const text = t(label);
  const ui = useUI();
  return (
    <Pressable
      accessibilityRole={isSelected === undefined ? "button" : "radio"}
      accessibilityLabel={text}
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
      onLongPress={
        onLongPress &&
        (() => {
          const isIgnored = isPalm.current?.();
          isPalm.current = null;
          if (!isIgnored) {
            onLongPress();
          }
        })
      }
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: isFlat ? "transparent" : ui.button },
        isSelected &&
          (isFlat
            ? { backgroundColor: ui.selected }
            : {
                borderColor: ui.selectedBorder,
                backgroundColor: ui.selected,
              }),
        pressed && { backgroundColor: ui.pressed },
        isDisabled && styles.disabled,
      ]}
    >
      {children ?? (
        <Text style={[styles.text, { color: ui.text }]}>{text}</Text>
      )}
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
    borderRadius: RADIUS.control,
    borderWidth: 2,
    borderColor: "transparent",
  },
  disabled: { opacity: 0.4 },
  text: { fontSize: 16 },
});
