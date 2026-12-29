import { StyleSheet, TextInput } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

import { TEXT_LINE_HEIGHT } from "./texts";

import type { SharedValue } from "react-native-reanimated";
import type { PagePosition } from "../modules/pen";

/**
 * A native text field where new text goes, with the soft keyboard. It
 * follows the page on the UI thread; its size is that of the zoom it opened
 * at. shortcut: Android's font while typing, the Excalidraw font once drawn.
 */
export const TextField = ({
  at,
  position,
  color,
  onChangeText,
  onDone,
  name,
  isLink = false,
  edit,
}: {
  /** in page coordinates, and the zoom it opened at */
  at: { x: number; y: number; scale: number };
  position: SharedValue<PagePosition>;
  color: string;
  onChangeText: (text: string) => void;
  onDone: () => void;
  /** a name to change, on one line, in place of new text */
  name?: string;
  /** a web address to type, on one line */
  isLink?: boolean;
  /** X01: a text to change, in its size and alignment; `at` is then its top
   * left, and `width` (page units) how wide it wraps */
  edit?: {
    text: string;
    fontSize: number;
    lineHeight: number;
    textAlign: string;
    width?: number;
  };
}) => {
  const style = useAnimatedStyle(() => {
    const { x, y, scale } = position.value;
    return {
      transform: [
        { translateX: x + at.x * scale },
        {
          translateY: y + (edit ? at.y : at.y - TEXT_LINE_HEIGHT / 2) * scale,
        },
      ],
    };
  });
  return (
    <Animated.View style={[styles.field, style]}>
      <TextInput
        autoFocus
        multiline={name === undefined && !isLink}
        defaultValue={edit?.text ?? name}
        selectTextOnFocus={!edit}
        accessibilityLabel={
          isLink ? "Web address" : name === undefined ? "Text" : "Name"
        }
        placeholder={isLink ? "Web address" : undefined}
        keyboardType={isLink ? "url" : "default"}
        autoCapitalize={isLink ? "none" : "sentences"}
        autoCorrect={!isLink}
        onChangeText={onChangeText}
        onBlur={onDone}
        style={[
          styles.input,
          edit
            ? {
                color,
                fontSize: edit.fontSize * at.scale,
                lineHeight: edit.fontSize * edit.lineHeight * at.scale,
                textAlign: edit.textAlign as "left" | "center" | "right",
                width: edit.width && edit.width * at.scale,
              }
            : {
                color,
                fontSize: 20 * at.scale,
                lineHeight: TEXT_LINE_HEIGHT * at.scale,
              },
        ]}
      />
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  field: { position: "absolute", left: 0, top: 0 },
  input: { padding: 0, minWidth: 48, textAlignVertical: "top" },
});
