import { useContext, useState } from "react";
import {
  BUCKET_FILL_BACKGROUND_PICKS,
  DEFAULT_ELEMENT_BACKGROUND_PICKS,
} from "@excalidraw/common";
import { StatusBar, StyleSheet, Text, View } from "react-native";

import type { ExcalidrawElementType } from "@excalidraw/element/types";

import { Button } from "./Button";
import { ColorButton, ColorSheet } from "./ColorSheet";
import { PinnedColors } from "./PinnedColors";
import { colorPins } from "./pins";
import { StyleButton } from "./StylePanel";
import { DragOut } from "./DragOut";
import { PEN_COLORS, PEN_WIDTHS } from "./strokes";
import { ThemeContext, toShown, useUI } from "./theme";

import type { DragPhase } from "./DragOut";
import type { ItemStyle } from "./properties";
import type { PictureSource } from "./pickPicture";
import type { SaveStatus } from "./noteEditor";
import type { ShapeKind } from "./shapes";
import type { Pen } from "./strokes";

export const SHAPES: { kind: ShapeKind; label: string }[] = [
  { kind: "rectangle", label: "Rectangle" },
  { kind: "diamond", label: "Diamond" },
  { kind: "ellipse", label: "Ellipse" },
  { kind: "stickynote", label: "Sticky note" },
  { kind: "frame", label: "Frame" },
];

export const isShape = (kind: Tool["kind"]): kind is ShapeKind =>
  SHAPES.some((shape) => shape.kind === kind);

export type Tool = Pen & {
  kind:
    | "pen"
    | "eraser"
    | "select"
    | "hand"
    | "line"
    | "arrow"
    | "text"
    /** the pen's sketch becomes the shape it looks like */
    | "autoshape"
    /** a tap fills the region enclosed there */
    | "fill"
    | "laser"
    | ShapeKind;
  /** a tap adds to the selection or removes from it, a box adds */
  isAdding: boolean;
  /** resizing keeps the width to height ratio (Shift on the website) */
  keepRatio: boolean;
  /** resizing keeps the centre (Alt on the website) */
  fromCenter: boolean;
  /** a pen drag on the paper draws a box, not a lasso */
  isBox: boolean;
  /** one finger writes like the pen (palms may then write too) */
  fingerDraws: boolean;
  /** R04: the arrow tool draws arrowheads at both ends */
  isDoubleArrow?: boolean;
  /** R01: new arrows don't bind to shapes */
  isUnbound?: boolean;
  /** a shape, line or arrow tool stays on after drawing; else Select takes
   * over with what was drawn selected */
  keepsTool: boolean;
  /** the pen's strokes get wider where it presses harder */
  hasPressure: boolean;
  /** of new shapes and lines, and of fills ("transparent": none) */
  background: string;
  /** of new shapes, lines and arrows; their stroke width is the pen's */
  style: ItemStyle;
};

/** whether the tool draws what has a background */
export const hasToolBackground = (kind: Tool["kind"]) =>
  kind === "rectangle" ||
  kind === "diamond" ||
  kind === "ellipse" ||
  kind === "line" ||
  kind === "fill";

type Props = {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  status: SaveStatus;
  onUndo: (() => void) | null;
  onRedo: (() => void) | null;
  onToggleTests: () => void;
  /** the app's menu (settings and commands) */
  onOpenMenu: () => void;
  /** a photo to add, from Android's photo picker or the camera */
  onAddPicture: (source: PictureSource) => void;
  /** a web page to embed, as a link card */
  onAddEmbed: () => void;
  /** a shape's button dragged out onto the page */
  onDragShape: (
    kind: ShapeKind,
    phase: DragPhase,
    x: number,
    y: number,
  ) => void;
};

export const Toolbar = ({
  tool,
  onToolChange,
  status,
  onUndo,
  onRedo,
  onToggleTests,
  onOpenMenu,
  onDragShape,
  onAddPicture,
  onAddEmbed,
}: Props) => {
  const ui = useUI();
  const theme = useContext(ThemeContext);
  const [isPicking, setIsPicking] = useState(false);
  const { pins } = colorPins.usePins();
  const isOtherColor =
    PEN_COLORS.every(({ color }) => color !== tool.color) &&
    !pins.includes(tool.color);
  // choosing a color or a width is for writing, or drawing shapes and lines
  const choose = (change: Partial<Tool>) =>
    onToolChange({
      ...tool,
      kind:
        isShape(tool.kind) ||
        tool.kind === "line" ||
        tool.kind === "arrow" ||
        tool.kind === "text" ||
        tool.kind === "autoshape" ||
        tool.kind === "fill"
          ? tool.kind
          : "pen",
      ...change,
    });
  return (
    <View style={[styles.bar, { backgroundColor: ui.bar }]}>
      <View style={styles.group} accessibilityRole="radiogroup">
        <Button
          label="Pen"
          isSelected={tool.kind === "pen"}
          onPress={() => choose({})}
        />
        <Button
          label="Eraser"
          isSelected={tool.kind === "eraser"}
          onPress={() => choose({ kind: "eraser" })}
        />
        <Button
          label="Select"
          isSelected={tool.kind === "select"}
          onPress={() => choose({ kind: "select" })}
        />
        <Button
          label="Hand"
          isSelected={tool.kind === "hand"}
          onPress={() => choose({ kind: "hand" })}
        />
        {SHAPES.map(({ kind, label }) => (
          <DragOut
            key={kind}
            onDrag={(phase, x, y) => onDragShape(kind, phase, x, y)}
          >
            <Button
              label={label}
              isSelected={tool.kind === kind}
              onPress={() => choose({ kind })}
            />
          </DragOut>
        ))}
        <Button
          label="Line"
          isSelected={tool.kind === "line"}
          onPress={() => choose({ kind: "line" })}
        />
        <Button
          label="Arrow"
          isSelected={tool.kind === "arrow" && !tool.isDoubleArrow}
          onPress={() => choose({ kind: "arrow", isDoubleArrow: false })}
        />
        <Button
          label="Double arrow"
          isSelected={tool.kind === "arrow" && !!tool.isDoubleArrow}
          onPress={() => choose({ kind: "arrow", isDoubleArrow: true })}
        />
        <Button
          label="Text"
          isSelected={tool.kind === "text"}
          onPress={() => choose({ kind: "text" })}
        />
        <Button
          label="Draw to shape"
          isSelected={tool.kind === "autoshape"}
          onPress={() => choose({ kind: "autoshape" })}
        />
        <Button
          label="Fill"
          isSelected={tool.kind === "fill"}
          onPress={() => choose({ kind: "fill" })}
        />
        <Button
          label="Laser"
          isSelected={tool.kind === "laser"}
          onPress={() => choose({ kind: "laser" })}
        />
        <Button label="Photo" onPress={() => onAddPicture("photos")} />
        <Button label="Camera" onPress={() => onAddPicture("camera")} />
        <Button label="Web embed" onPress={onAddEmbed} />
      </View>
      {(tool.kind === "select" || isShape(tool.kind)) && (
        <View style={styles.group}>
          {tool.kind === "select" && (
            <>
              <Button
                label="Box select"
                isSelected={tool.isBox}
                onPress={() => onToolChange({ ...tool, isBox: !tool.isBox })}
              />
              <Button
                label="Add to selection"
                isSelected={tool.isAdding}
                onPress={() =>
                  onToolChange({ ...tool, isAdding: !tool.isAdding })
                }
              />
            </>
          )}
          <Button
            label="Keep ratio"
            isSelected={tool.keepRatio}
            onPress={() =>
              onToolChange({ ...tool, keepRatio: !tool.keepRatio })
            }
          />
          <Button
            label="From centre"
            isSelected={tool.fromCenter}
            onPress={() =>
              onToolChange({ ...tool, fromCenter: !tool.fromCenter })
            }
          />
        </View>
      )}
      {(isShape(tool.kind) ||
        tool.kind === "line" ||
        tool.kind === "arrow" ||
        tool.kind === "text" ||
        tool.kind === "autoshape") && (
        <Button
          label="Keep tool"
          isSelected={tool.keepsTool}
          onPress={() => onToolChange({ ...tool, keepsTool: !tool.keepsTool })}
        />
      )}
      {tool.kind === "arrow" && (
        <Button
          label="Bind to shapes"
          isSelected={!tool.isUnbound}
          onPress={() => onToolChange({ ...tool, isUnbound: !tool.isUnbound })}
        />
      )}
      <View style={styles.group} accessibilityRole="radiogroup">
        {PEN_COLORS.map(({ name, color }) => (
          <Button
            key={color}
            label={name}
            isSelected={tool.color === color}
            onPress={() => choose({ color })}
          >
            <View
              style={[styles.color, { backgroundColor: toShown(color, theme) }]}
            />
          </Button>
        ))}
        <PinnedColors
          color={tool.color}
          onChoose={(color) => choose({ color })}
        />
        <Button
          label="More colours"
          isSelected={isOtherColor}
          onPress={() => setIsPicking(true)}
        >
          <View
            style={[
              styles.color,
              styles.more,
              { borderColor: ui.text },
              isOtherColor && { backgroundColor: toShown(tool.color, theme) },
            ]}
          />
        </Button>
        {isPicking && (
          <ColorSheet
            title="Stroke colour"
            colorKey="strokeColor"
            color={tool.color}
            onChange={(color) => choose({ color })}
            onClose={() => setIsPicking(false)}
          />
        )}
      </View>
      {(isShape(tool.kind) ||
        tool.kind === "line" ||
        tool.kind === "arrow") && (
        <StyleButton
          getValue={(property) =>
            property.key !== "strokeWidth" &&
            property.applies(tool.kind as ExcalidrawElementType)
              ? tool.style[property.key]
              : undefined
          }
          onChange={(property, value) =>
            onToolChange({
              ...tool,
              style: { ...tool.style, [property.key]: value },
            })
          }
        />
      )}
      {hasToolBackground(tool.kind) && (
        <View style={styles.group} accessibilityRole="radiogroup">
          {(tool.kind === "fill"
            ? BUCKET_FILL_BACKGROUND_PICKS
            : DEFAULT_ELEMENT_BACKGROUND_PICKS
          ).map((color) => (
            <Button
              key={color}
              label={
                color === "transparent"
                  ? "No background"
                  : `Background ${color}`
              }
              isSelected={tool.background === color}
              onPress={() => onToolChange({ ...tool, background: color })}
            >
              <View
                style={[
                  styles.color,
                  styles.square,
                  { borderColor: ui.muted },
                  color === "transparent"
                    ? styles.none
                    : { backgroundColor: toShown(color, theme) },
                ]}
              />
            </Button>
          ))}
          <ColorButton
            title="Background"
            colorKey="backgroundColor"
            color={tool.background}
            onChange={(background) => onToolChange({ ...tool, background })}
          />
        </View>
      )}
      <View style={styles.group} accessibilityRole="radiogroup">
        {PEN_WIDTHS.map(({ name, width }) => (
          <Button
            key={width}
            label={name}
            isSelected={tool.width === width}
            onPress={() => choose({ width })}
          >
            <View
              style={[
                styles.width,
                { height: 4 * width, backgroundColor: ui.text },
              ]}
            />
          </Button>
        ))}
      </View>
      {tool.kind === "pen" && (
        <Button
          label="Pressure"
          isSelected={tool.hasPressure}
          onPress={() =>
            onToolChange({ ...tool, hasPressure: !tool.hasPressure })
          }
        />
      )}
      <Button
        label="Finger draws"
        isSelected={tool.fingerDraws}
        onPress={() =>
          onToolChange({ ...tool, fingerDraws: !tool.fingerDraws })
        }
      />
      <View style={styles.group}>
        <Button label="Undo" isDisabled={!onUndo} onPress={() => onUndo?.()} />
        <Button label="Redo" isDisabled={!onRedo} onPress={() => onRedo?.()} />
      </View>
      <View style={styles.group}>
        <Text style={[styles.status, { color: ui.muted }]}>
          {status === "saved" && "Saved"}
          {status === "saving" && "Saving…"}
        </Text>
        <Button label="Test" onPress={onToggleTests} />
        <Button label="Menu" onPress={onOpenMenu} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    columnGap: 20,
    rowGap: 4,
    paddingTop: (StatusBar.currentHeight ?? 0) + 4,
    paddingBottom: 4,
    paddingHorizontal: 8,
  },
  // (wraps when there are more tools than fit across the screen)
  group: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
  },
  color: { width: 24, height: 24, borderRadius: 12 },
  more: { borderWidth: 2, borderStyle: "dashed" },
  square: { borderRadius: 4, borderWidth: 1 },
  // (no background: a dashed red edge, as in the colour sheet)
  none: { borderColor: "#e03131", borderStyle: "dashed", borderWidth: 2 },
  width: { width: 24, borderRadius: 4 },
  // as wide for both texts, so that the bar doesn't move after every stroke
  status: { width: 72, fontSize: 16 },
});
