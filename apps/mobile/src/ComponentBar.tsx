import { useContext } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Canvas, Group, Picture } from "react-native-skia";

import { Button } from "./Button";
import { DragOut } from "./DragOut";
import { getComponentPicture } from "./render/componentPreview";
import { getCategories, getComponentName, LOGO_CREDITS } from "./systemDesign";
import { ThemeContext, useUI } from "./theme";

import type { ReactNode } from "react";
import type { DragPhase } from "./DragOut";
import type { SystemDesignComponent } from "./systemDesign";

const PREVIEW_WIDTH = 56;
const PREVIEW_HEIGHT = 40;

/** a component drawn small, by the page's own renderer */
const Preview = ({ component }: { component: SystemDesignComponent }) => {
  const theme = useContext(ThemeContext);
  const { picture, width, height } = getComponentPicture(component, theme);
  const scale = Math.min(PREVIEW_WIDTH / width, PREVIEW_HEIGHT / height);
  return (
    <Canvas
      style={styles.preview}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      <Group
        transform={[
          { translateX: PREVIEW_WIDTH / 2 },
          { translateY: PREVIEW_HEIGHT / 2 },
          { scale },
        ]}
      >
        <Picture picture={picture} />
      </Group>
    </Canvas>
  );
};

/**
 * SD05: the System Design components by category, in a bar along the top; a
 * tap places one in the middle of the view, a drag down onto the page places
 * it there (SD06). `tools` go first (SD07).
 */
export const ComponentBar = ({
  tools,
  onPlace,
  onDrag,
}: {
  tools?: ReactNode;
  onPlace: (component: SystemDesignComponent) => void;
  onDrag: (
    component: SystemDesignComponent,
    phase: DragPhase,
    x: number,
    y: number,
  ) => void;
}) => {
  const ui = useUI();
  return (
    <View
      style={[styles.bar, { backgroundColor: ui.bar, borderColor: ui.muted }]}
      accessibilityRole="toolbar"
      accessibilityLabel="Components"
    >
      <ScrollView horizontal contentContainerStyle={styles.row}>
        {tools}
        {getCategories().map(({ category, name, components }) => (
          <View key={category} style={styles.category}>
            <Text style={[styles.name, { color: ui.muted }]}>{name}</Text>
            <View style={styles.row}>
              {components.map((component) => (
                <DragOut
                  key={component.id}
                  onDrag={(phase, x, y) => onDrag(component, phase, x, y)}
                >
                  <Button
                    label={getComponentName(component)}
                    onPress={() => onPlace(component)}
                  >
                    <View style={styles.component}>
                      <Preview component={component} />
                      <Text
                        style={[styles.label, { color: ui.text }]}
                        numberOfLines={1}
                      >
                        {getComponentName(component)}
                      </Text>
                    </View>
                  </Button>
                </DragOut>
              ))}
            </View>
          </View>
        ))}
        <View style={styles.credits}>
          {LOGO_CREDITS.map((credit) => (
            <Text key={credit} style={[styles.credit, { color: ui.muted }]}>
              {credit}
            </Text>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: "row", alignItems: "flex-end", gap: 4, padding: 4 },
  category: { gap: 2, marginRight: 12 },
  name: { fontSize: 12, marginLeft: 4 },
  component: { alignItems: "center", width: 72 },
  preview: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT },
  label: { fontSize: 12 },
  credits: { width: 320, justifyContent: "center", paddingHorizontal: 8 },
  credit: { fontSize: 10 },
});
