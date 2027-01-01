import { getCommonBounds } from "@excalidraw/element";
import { useContext, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { Canvas, Group, Picture } from "react-native-skia";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { Button } from "./Button";
import { Sheet, SheetTitle } from "./HelpSheet";
import { mermaidToElements } from "./mermaid";
import { drawElements } from "./render/componentPreview";
import { ThemeContext, useUI } from "./theme";

type Diagram = Awaited<ReturnType<typeof mermaidToElements>>;

const EXAMPLE = `flowchart TD
  A[Idea] --> B{Worth it?}
  B -->|Yes| C[Build it]
  B -->|No| D[Drop it]`;

const PREVIEW_HEIGHT = 240;
/** how long typing pauses before the preview is made again, in ms */
const PREVIEW_DELAY = 400;

/**
 * M01: Mermaid to diagram: a field for the Mermaid text, the diagram it makes
 * (drawn as on the page), and Insert, which adds it in one undo step.
 */
export const MermaidSheet = ({
  onInsert,
  onClose,
}: {
  onInsert: (diagram: Diagram) => void;
  onClose: () => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [text, setText] = useState(EXAMPLE);
  const [diagram, setDiagram] = useState<Diagram | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    const timer = setTimeout(
      () =>
        mermaidToElements(text).then(
          (made) => {
            if (isCurrent) {
              setDiagram(made.elements.length ? made : null);
              setError(made.elements.length ? null : "Nothing to draw");
            }
          },
          (reason: unknown) => {
            if (isCurrent) {
              setDiagram(null);
              setError(
                reason instanceof Error ? reason.message : String(reason),
              );
            }
          },
        ),
      PREVIEW_DELAY,
    );
    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [text]);
  const preview = useMemo(() => {
    if (!diagram || !width) {
      return null;
    }
    const [left, top, right, bottom] = getCommonBounds(
      diagram.elements as NonDeletedExcalidrawElement[],
    );
    const scale = Math.min(
      1,
      (width - 16) / Math.max(1, right - left),
      (PREVIEW_HEIGHT - 16) / Math.max(1, bottom - top),
    );
    return {
      picture: drawElements(diagram.elements, diagram.files, theme),
      transform: [
        { translateX: width / 2 },
        { translateY: PREVIEW_HEIGHT / 2 },
        { scale },
        { translateX: -(left + right) / 2 },
        { translateY: -(top + bottom) / 2 },
      ],
    };
  }, [diagram, width, theme]);
  return (
    <Sheet onClose={onClose}>
      <SheetTitle>Mermaid to diagram</SheetTitle>
      <TextInput
        multiline
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Mermaid text"
        style={[styles.field, { color: ui.text, borderColor: ui.muted }]}
      />
      <View
        style={[styles.preview, { borderColor: ui.muted }]}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        accessible
        accessibilityLabel={error ?? "Preview"}
      >
        {preview ? (
          <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            <Group transform={preview.transform}>
              <Picture picture={preview.picture} />
            </Group>
          </Canvas>
        ) : (
          <Text style={[styles.error, { color: ui.muted }]}>
            {error ?? "..."}
          </Text>
        )}
      </View>
      <Button
        label="Insert"
        isDisabled={!diagram}
        onPress={() => {
          if (diagram) {
            onInsert(diagram);
            onClose();
          }
        }}
      />
    </Sheet>
  );
};

const styles = StyleSheet.create({
  field: {
    minHeight: 120,
    maxHeight: 240,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    padding: 8,
    fontFamily: "monospace",
    fontSize: 16,
    textAlignVertical: "top",
  },
  preview: {
    height: PREVIEW_HEIGHT,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { fontSize: 14, padding: 8 },
});
