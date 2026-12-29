import {
  COLOR_PALETTE,
  DEFAULT_CANVAS_BACKGROUND_PICKS,
} from "@excalidraw/common";
import { useContext, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Button } from "./Button";
import { t } from "./i18n";
import { ColorSheet } from "./ColorSheet";
import { ThemeContext, toShown, useUI } from "./theme";

/** The paper's colour as shown: a transparent canvas shows white. */
export const getPaperColor = (viewBackgroundColor: string | undefined) =>
  !viewBackgroundColor || viewBackgroundColor === "transparent"
    ? COLOR_PALETTE.white
    : viewBackgroundColor;

/** V06: the website's quick canvas colours, and any other in a sheet. */
export const CanvasColors = ({
  color,
  onChange,
}: {
  color: string;
  onChange: (color: string) => void;
}) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [isPicking, setIsPicking] = useState(false);
  const isOther = !DEFAULT_CANVAS_BACKGROUND_PICKS.includes(color);
  return (
    <View style={styles.column}>
      <Text style={[styles.title, { color: ui.text }]}>
        {t("Canvas colour")}
      </Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {DEFAULT_CANVAS_BACKGROUND_PICKS.map((each) => (
          <Button
            key={each}
            label={`Canvas ${each}`}
            isSelected={each === color}
            onPress={() => onChange(each)}
          >
            <View
              style={[
                styles.swatch,
                {
                  borderColor: ui.muted,
                  backgroundColor: toShown(each, theme),
                },
              ]}
            />
          </Button>
        ))}
        <Button
          label="More canvas colours"
          isSelected={isOther}
          onPress={() => setIsPicking(true)}
        >
          <View
            style={[
              styles.swatch,
              styles.more,
              { borderColor: ui.text },
              isOther && {
                backgroundColor: toShown(getPaperColor(color), theme),
              },
            ]}
          />
        </Button>
      </View>
      {isPicking && (
        <ColorSheet
          title="Canvas colour"
          colorKey="backgroundColor"
          color={color}
          onChange={onChange}
          onClose={() => setIsPicking(false)}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  column: { gap: 8, marginTop: 8 },
  title: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  swatch: { width: 24, height: 24, borderRadius: 6, borderWidth: 1 },
  more: { borderStyle: "dashed", borderWidth: 2 },
});
