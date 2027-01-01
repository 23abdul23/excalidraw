import { useContext, useState } from "react";
import {
  BUCKET_FILL_BACKGROUND_PICKS,
  DEFAULT_ELEMENT_BACKGROUND_PICKS,
} from "@excalidraw/common";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { ExcalidrawElementType } from "@excalidraw/element/types";

import { Button } from "./Button";
import { ColorButton, ColorSheet } from "./ColorSheet";
import { FLOATING, TOP_OFFSET } from "./floating";
import { t } from "./i18n";
import { Icon } from "./icons";
import { PinnedColors } from "./PinnedColors";
import { colorPins } from "./pins";
import { StyleButton } from "./StylePanel";
import { DragOut } from "./DragOut";
import { PEN_COLORS, PEN_WIDTHS } from "./strokes";
import { ThemeContext, toShown, useUI } from "./theme";

import type { DragPhase } from "./DragOut";
import type { ReactNode } from "react";
import type { IconName } from "./icons";
import type { ItemStyle } from "./properties";
import type { PictureSource } from "./pickPicture";
import type { SaveStatus } from "./noteEditor";
import type { ShapeKind } from "./shapes";
import type { Pen } from "./strokes";

/** the shapes in the bar; the others of SHAPES are under More tools */
const BAR_SHAPES = ["rectangle", "diamond", "ellipse"];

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

/** a tool of the bar: an icon, with its name for screen readers */
const ToolButton = ({
  label,
  icon,
  isSelected,
  onPress,
}: {
  label: string;
  icon: IconName;
  isSelected?: boolean;
  onPress: () => void;
}) => {
  const ui = useUI();
  return (
    <Button label={label} isFlat isSelected={isSelected} onPress={onPress}>
      <Icon name={icon} color={isSelected ? ui.accent : undefined} />
    </Button>
  );
};

/** a row of the properties panel, with its name */
const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => {
  const ui = useUI();
  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: ui.muted }]}>{t(title)}</Text>
      <View style={styles.options}>{children}</View>
    </View>
  );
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
  const [isMore, setIsMore] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(true);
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
  const card = [
    styles.card,
    { backgroundColor: ui.bar, borderColor: ui.border },
  ];
  // a tool of More tools: chosen, then the popover closes
  const pick = (change: Partial<Tool>) => {
    setIsMore(false);
    choose(change);
  };
  const isMoreSelected =
    tool.kind === "autoshape" ||
    tool.kind === "fill" ||
    tool.kind === "laser" ||
    tool.kind === "stickynote" ||
    tool.kind === "frame" ||
    (tool.kind === "arrow" && !!tool.isDoubleArrow);
  const hasKeepTool =
    isShape(tool.kind) ||
    tool.kind === "line" ||
    tool.kind === "arrow" ||
    tool.kind === "text" ||
    tool.kind === "autoshape";
  const toggle = (label: string, change: Partial<Tool>, isOn: boolean) => (
    <Button
      key={label}
      label={label}
      isSelected={isOn}
      onPress={() => onToolChange({ ...tool, ...change })}
    />
  );
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <View style={styles.sideStart}>
          <View style={[card, styles.group]}>
            <ToolButton label="Menu" icon="menu" onPress={onOpenMenu} />
            <Button
              label="Properties"
              isFlat
              isSelected={isPanelOpen}
              onPress={() => setIsPanelOpen(!isPanelOpen)}
            >
              <Icon name="style" color={isPanelOpen ? ui.accent : undefined} />
            </Button>
            <View style={styles.status}>
              {status === "saved" && <Icon name="check" size={16} />}
              <Text style={[styles.statusText, { color: ui.muted }]}>
                {status === "saved" && t("Saved")}
                {status === "saving" && t("Saving…")}
              </Text>
            </View>
          </View>
        </View>
        <View style={[card, styles.group]} accessibilityRole="radiogroup">
          <ToolButton
            label="Hand"
            icon="hand"
            isSelected={tool.kind === "hand"}
            onPress={() => choose({ kind: "hand" })}
          />
          <ToolButton
            label="Select"
            icon="select"
            isSelected={tool.kind === "select"}
            onPress={() => choose({ kind: "select" })}
          />
          {SHAPES.filter(({ kind }) => BAR_SHAPES.includes(kind)).map(
            ({ kind, label }) => (
              <DragOut
                key={kind}
                onDrag={(phase, x, y) => onDragShape(kind, phase, x, y)}
              >
                <ToolButton
                  label={label}
                  icon={kind as IconName}
                  isSelected={tool.kind === kind}
                  onPress={() => choose({ kind })}
                />
              </DragOut>
            ),
          )}
          <ToolButton
            label="Arrow"
            icon="arrow"
            isSelected={tool.kind === "arrow" && !tool.isDoubleArrow}
            onPress={() => choose({ kind: "arrow", isDoubleArrow: false })}
          />
          <ToolButton
            label="Line"
            icon="line"
            isSelected={tool.kind === "line"}
            onPress={() => choose({ kind: "line" })}
          />
          <ToolButton
            label="Pen"
            icon="pen"
            isSelected={tool.kind === "pen"}
            onPress={() => choose({})}
          />
          <ToolButton
            label="Text"
            icon="text"
            isSelected={tool.kind === "text"}
            onPress={() => choose({ kind: "text" })}
          />
          <ToolButton
            label="Photo"
            icon="image"
            onPress={() => onAddPicture("photos")}
          />
          <ToolButton
            label="Eraser"
            icon="eraser"
            isSelected={tool.kind === "eraser"}
            onPress={() => choose({ kind: "eraser" })}
          />
          <View style={[styles.divider, { backgroundColor: ui.border }]} />
          <Button
            label="More tools"
            isFlat
            isSelected={isMore || isMoreSelected}
            onPress={() => setIsMore(!isMore)}
          >
            <Icon
              name="more"
              color={isMore || isMoreSelected ? ui.accent : undefined}
            />
          </Button>
        </View>
        <View style={styles.sideEnd}>
          <View style={[card, styles.group]}>
            <Button
              label="Undo"
              isFlat
              isDisabled={!onUndo}
              onPress={() => onUndo?.()}
            >
              <Icon name="undo" />
            </Button>
            <Button
              label="Redo"
              isFlat
              isDisabled={!onRedo}
              onPress={() => onRedo?.()}
            >
              <Icon name="redo" />
            </Button>
          </View>
        </View>
      </View>
      {isMore && (
        <View style={[card, styles.more]}>
          {SHAPES.filter(({ kind }) => !BAR_SHAPES.includes(kind)).map(
            ({ kind, label }) => (
              <DragOut
                key={kind}
                onDrag={(phase, x, y) => {
                  onDragShape(kind, phase, x, y);
                  if (phase === "drop" || phase === "cancel") {
                    setIsMore(false);
                  }
                }}
              >
                <MoreItem
                  label={label}
                  icon={kind as IconName}
                  isSelected={tool.kind === kind}
                  onPress={() => pick({ kind })}
                />
              </DragOut>
            ),
          )}
          <MoreItem
            label="Double arrow"
            icon="doubleArrow"
            isSelected={tool.kind === "arrow" && !!tool.isDoubleArrow}
            onPress={() => pick({ kind: "arrow", isDoubleArrow: true })}
          />
          <MoreItem
            label="Draw to shape"
            icon="autoshape"
            isSelected={tool.kind === "autoshape"}
            onPress={() => pick({ kind: "autoshape" })}
          />
          <MoreItem
            label="Fill"
            icon="fill"
            isSelected={tool.kind === "fill"}
            onPress={() => pick({ kind: "fill" })}
          />
          <MoreItem
            label="Laser"
            icon="laser"
            isSelected={tool.kind === "laser"}
            onPress={() => pick({ kind: "laser" })}
          />
          <MoreItem
            label="Camera"
            icon="camera"
            onPress={() => {
              setIsMore(false);
              onAddPicture("camera");
            }}
          />
          <MoreItem
            label="Web embed"
            icon="embed"
            onPress={() => {
              setIsMore(false);
              onAddEmbed();
            }}
          />
        </View>
      )}
      {isPanelOpen && (
        <ScrollView
          style={[card, styles.panel]}
          contentContainerStyle={styles.panelContent}
        >
          <Section title="Stroke">
            <View style={styles.swatches} accessibilityRole="radiogroup">
              {PEN_COLORS.map(({ name, color }) => (
                <Button
                  key={color}
                  label={name}
                  isFlat
                  isSelected={tool.color === color}
                  onPress={() => choose({ color })}
                >
                  <View
                    style={[
                      styles.color,
                      { backgroundColor: toShown(color, theme) },
                    ]}
                  />
                </Button>
              ))}
              <PinnedColors
                color={tool.color}
                onChoose={(color) => choose({ color })}
              />
              <Button
                label="More colours"
                isFlat
                isSelected={isOtherColor}
                onPress={() => setIsPicking(true)}
              >
                <View
                  style={[
                    styles.color,
                    styles.dashed,
                    { borderColor: ui.text },
                    isOtherColor && {
                      backgroundColor: toShown(tool.color, theme),
                    },
                  ]}
                />
              </Button>
            </View>
            {isPicking && (
              <ColorSheet
                title="Stroke colour"
                colorKey="strokeColor"
                color={tool.color}
                onChange={(color) => choose({ color })}
                onClose={() => setIsPicking(false)}
              />
            )}
          </Section>
          {hasToolBackground(tool.kind) && (
            <Section title="Background">
              <View style={styles.swatches} accessibilityRole="radiogroup">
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
                    isFlat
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
                  onChange={(background) =>
                    onToolChange({ ...tool, background })
                  }
                />
              </View>
            </Section>
          )}
          <Section title="Stroke width">
            <View style={styles.swatches} accessibilityRole="radiogroup">
              {PEN_WIDTHS.map(({ name, width }) => (
                <Button
                  key={width}
                  label={name}
                  isFlat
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
          </Section>
          <Section title="Tool options">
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
            {tool.kind === "select" && (
              <>
                {toggle("Box select", { isBox: !tool.isBox }, tool.isBox)}
                {toggle(
                  "Add to selection",
                  { isAdding: !tool.isAdding },
                  tool.isAdding,
                )}
              </>
            )}
            {(tool.kind === "select" || isShape(tool.kind)) && (
              <>
                {toggle(
                  "Keep ratio",
                  { keepRatio: !tool.keepRatio },
                  tool.keepRatio,
                )}
                {toggle(
                  "From centre",
                  { fromCenter: !tool.fromCenter },
                  tool.fromCenter,
                )}
              </>
            )}
            {hasKeepTool &&
              toggle(
                "Keep tool",
                { keepsTool: !tool.keepsTool },
                tool.keepsTool,
              )}
            {tool.kind === "arrow" && (
              <Button
                label="Bind to shapes"
                isSelected={!tool.isUnbound}
                onPress={() =>
                  onToolChange({ ...tool, isUnbound: !tool.isUnbound })
                }
              />
            )}
            {tool.kind === "pen" &&
              toggle(
                "Pressure",
                { hasPressure: !tool.hasPressure },
                tool.hasPressure,
              )}
            {toggle(
              "Finger draws",
              { fingerDraws: !tool.fingerDraws },
              tool.fingerDraws,
            )}
            <Button label="Test" onPress={onToggleTests} />
          </Section>
        </ScrollView>
      )}
    </View>
  );
};

/** a tool under More tools: its icon and its name */
const MoreItem = ({
  label,
  icon,
  isSelected,
  onPress,
}: {
  label: string;
  icon: IconName;
  isSelected?: boolean;
  onPress: () => void;
}) => {
  const ui = useUI();
  return (
    <Button label={label} isSelected={isSelected} isFlat onPress={onPress}>
      <View style={styles.moreItem}>
        <Icon name={icon} color={isSelected ? ui.accent : undefined} />
        <Text style={[styles.moreText, { color: ui.text }]}>{t(label)}</Text>
      </View>
    </Button>
  );
};

const styles = StyleSheet.create({
  // over the page, but only the cards take touches: the pen writes under them
  root: {
    ...StyleSheet.absoluteFill,
    paddingTop: TOP_OFFSET,
    paddingHorizontal: 16,
    gap: 8,
    pointerEvents: "box-none",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
    pointerEvents: "box-none",
  },
  sideStart: { flex: 1, alignItems: "flex-start", pointerEvents: "box-none" },
  sideEnd: { flex: 1, alignItems: "flex-end", pointerEvents: "box-none" },
  card: { ...FLOATING, padding: 4 },
  group: { flexDirection: "row", alignItems: "center", gap: 4 },
  divider: { width: 1, height: 24 },
  // as wide for both texts, so that the bar doesn't move after every stroke
  status: {
    width: 104,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
  },
  statusText: { fontSize: 16 },
  more: {
    position: "absolute",
    top: TOP_OFFSET + 64,
    alignSelf: "center",
    width: 360,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  moreItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  moreText: { fontSize: 16 },
  // (leaves room for the zoom bar below)
  panel: {
    alignSelf: "flex-start",
    flexGrow: 0,
    flexShrink: 1,
    width: 288,
    marginBottom: 96,
  },
  panelContent: { padding: 8, gap: 12 },
  section: { gap: 4 },
  title: { fontSize: 14 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  swatches: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  color: { width: 24, height: 24, borderRadius: 12 },
  dashed: { borderWidth: 2, borderStyle: "dashed" },
  square: { borderRadius: 4, borderWidth: 1 },
  // (no background: a dashed red edge, as in the colour sheet)
  none: { borderColor: "#e03131", borderStyle: "dashed", borderWidth: 2 },
  width: { width: 24, borderRadius: 4 },
});
