import { useEffect, useReducer, useRef, useState } from "react";
import { StatusBar, StyleSheet, Text, View } from "react-native";
import Animated, {
  useDerivedValue,
  useEvent,
  useSharedValue,
} from "react-native-reanimated";
import { Canvas, createPicture, Picture } from "react-native-skia";
import { scheduleOnRN } from "react-native-worklets";

import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

import { PenView } from "../modules/pen";

import { reportError } from "./errors";
import { generateStrokes } from "./generatedPage";
import { NoteEditor } from "./noteEditor";
import { BAND_HEIGHT, drawPage, PAGE_WIDTH, PageCache } from "./pageCache";
import { getStrokePath } from "./strokePath";
import { setPenDown } from "./penActivity";
import {
  DEFAULT_PEN,
  ERASER_WIDTH,
  getBrushWidth,
  strokeToElement,
} from "./strokes";
import { TestPanel } from "./TestPanel";
import { Toolbar } from "./Toolbar";

import type { PagePosition, PenStroke, PenViewRef } from "../modules/pen";
import type { SaveStatus } from "./noteEditor";
import type { Layer, Stroke } from "./pageCache";
import type { NoteSession } from "./storage/notes";
import type { Tool } from "./Toolbar";

const AnimatedPenView = Animated.createAnimatedComponent(PenView);

const WARNINGS: Partial<Record<SaveStatus, string>> = {
  failed: "Not saved! Keep the app open: it tries again.",
  outvoted: "Not all changes were saved. Please restart the app.",
};

const toStroke = (element: ExcalidrawFreeDrawElement): Stroke => {
  const path = getStrokePath(element);
  const { x, y, width, height } = path.getBounds();
  return {
    path,
    bounds: { left: x, top: y, right: x + width, bottom: y + height },
    color: element.strokeColor,
    index: element.index ?? "",
  };
};

/** The page of a note. Its strokes are drawn by their ids. */
export const Editor = ({ note }: { note: NoteSession }) => {
  const penRef = useRef<PenViewRef>(null);
  const [tool, setTool] = useState<Tool>({ ...DEFAULT_PEN, isEraser: false });
  const [isTesting, setIsTesting] = useState(false);
  const [hasPressure, setHasPressure] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [contentBottom, setContentBottom] = useState(0);

  const position = useSharedValue<PagePosition>({
    x: 0,
    y: 0,
    scale: 1,
    isMoving: false,
  });
  const topBand = useSharedValue(0);
  const layers = useSharedValue<Layer[]>([]);

  const [cache] = useState(
    () => new PageCache((newLayers) => (layers.value = newLayers)),
  );
  const [onPosition] = useState(
    () => (newPosition: PagePosition) => cache.setPosition(newPosition),
  );

  /** what is on the page */
  const strokes = useRef(new Map<string, Stroke>());
  /** strokes of the test panel, which are never saved */
  const generated = useRef<Stroke[]>([]);
  const received = useRef({ strokes: 0, points: 0 });

  // an empty screen follows the content; in steps, as a change costs a redraw
  const pageHeight =
    (Math.ceil(contentBottom / BAND_HEIGHT) + 1) * BAND_HEIGHT + size.height;

  useEffect(() => {
    cache.setView({ ...size, pageHeight });
  }, [cache, size, pageHeight]);

  const show = (added: Stroke[]) => {
    cache.add(added);
    const bottom = Math.max(...added.map(({ bounds }) => bounds.bottom));
    setContentBottom((prev) => Math.max(prev, bottom));
  };

  const [, refresh] = useReducer((count: number) => count + 1, 0);

  /** Makes the page show these elements as they are now. */
  const update = (ids: string[]) => {
    const added: Stroke[] = [];
    const removed: Stroke[] = [];
    for (const id of ids) {
      const element = editor.getStroke(id);
      const shown = strokes.current.get(id);
      if (element && !shown) {
        const stroke = toStroke(element);
        strokes.current.set(id, stroke);
        added.push(stroke);
      } else if (!element && shown) {
        strokes.current.delete(id);
        removed.push(shown);
      }
    }
    if (removed.length) {
      cache.remove(removed);
    }
    if (added.length) {
      show(added);
    }
  };

  const [editor] = useState(
    () =>
      new NoteEditor(note, (ids) => {
        update(ids);
        refresh();
      }),
  );

  // a few at a time, so that writing is possible meanwhile
  useEffect(() => {
    const ids = editor.getIds();
    let timer: ReturnType<typeof setTimeout>;
    const showNext = () => {
      update(ids.splice(0, 20));
      if (ids.length) {
        timer = setTimeout(showNext, 0);
      }
    };
    showNext();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generation = useRef(0);

  const clearGenerated = () => {
    generation.current++;
    cache.remove(generated.current);
    generated.current = [];
  };

  const generate = () => {
    clearGenerated();
    const current = generation.current;
    const newStrokes = generateStrokes();
    const showNext = () => {
      if (current !== generation.current || !newStrokes.length) {
        return;
      }
      const added = newStrokes
        .splice(0, 20)
        .map((points) => toStroke(strokeToElement(points, false)));
      generated.current.push(...added);
      show(added);
      setTimeout(showNext, 0);
    };
    showNext();
  };

  const onStroke = ({ id, points, erase }: PenStroke) => {
    if (erase) {
      editor.erase(points);
      return;
    }
    received.current.strokes++;
    received.current.points += points.length / 3;
    // the pen's copy stays until the stroke is saved
    editor
      .add(strokeToElement(points, hasPressure, tool))
      .then(() => penRef.current?.release(id))
      .catch(reportError);
  };

  // Worklets catch their own errors: release builds would close the app.
  const onViewChange = useEvent<PagePosition>(
    ({ x, y, scale, isMoving }) => {
      "worklet";
      try {
        position.value = { x, y, scale, isMoving };
        const band = Math.floor(-y / scale / BAND_HEIGHT);
        if (!isMoving || band !== topBand.value) {
          topBand.value = band;
          scheduleOnRN(onPosition, { x, y, scale, isMoving });
        }
      } catch (error) {
        scheduleOnRN(reportError, `onViewChange: ${error}`);
      }
    },
    ["onViewChange"],
  );

  const picture = useDerivedValue(() =>
    createPicture((canvas) => {
      try {
        drawPage(canvas, layers.value, position.value, {
          height: size.height,
          pageHeight,
        });
      } catch (error) {
        scheduleOnRN(reportError, `drawPage: ${error}`);
      }
    }),
  );

  const warning = WARNINGS[editor.status];
  const unknown = editor.unknownCount;

  return (
    <View style={styles.fill}>
      <StatusBar barStyle="dark-content" />
      <Toolbar
        tool={tool}
        onToolChange={setTool}
        status={editor.status}
        onUndo={editor.canUndo ? () => editor.undo() : null}
        onRedo={editor.canRedo ? () => editor.redo() : null}
        onToggleTests={() => setIsTesting(!isTesting)}
      />
      <View
        style={styles.page}
        onLayout={({ nativeEvent: { layout } }) =>
          setSize({ width: layout.width, height: layout.height })
        }
      >
        <Canvas style={StyleSheet.absoluteFill} android={{ opaque: true }}>
          <Picture picture={picture} />
        </Canvas>
        <AnimatedPenView
          ref={penRef}
          style={StyleSheet.absoluteFill}
          brushWidth={getBrushWidth(tool.width, hasPressure)}
          pressurePen={hasPressure}
          inkColor={tool.color}
          eraser={tool.isEraser}
          eraserWidth={ERASER_WIDTH}
          pageWidth={PAGE_WIDTH}
          pageHeight={pageHeight}
          onStroke={({ nativeEvent }) => onStroke(nativeEvent)}
          onPenChange={({ nativeEvent }) => setPenDown(nativeEvent.isDown)}
          onViewChange={onViewChange}
        />
        {isTesting && (
          <TestPanel
            penRef={penRef}
            getReceived={() => ({
              ...received.current,
              onPage: strokes.current.size + generated.current.length,
            })}
            hasPressure={hasPressure}
            onTogglePressure={() => setHasPressure(!hasPressure)}
            onClear={clearGenerated}
            onGenerate={generate}
            onReset={() => {
              received.current = { strokes: 0, points: 0 };
              penRef.current?.resetStats().catch(reportError);
            }}
          />
        )}
        {unknown > 0 && (
          <Text style={styles.notice} accessibilityLiveRegion="polite">
            {unknown === 1
              ? "1 item can't be shown here. It stays in the note."
              : `${unknown} items can't be shown here. They stay in the note.`}
          </Text>
        )}
        {warning && (
          <Text
            style={styles.warning}
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
          >
            {warning}
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // (the ink of the pen must not go over the bar)
  page: { flex: 1, overflow: "hidden" },
  notice: {
    position: "absolute",
    top: 8,
    alignSelf: "center",
    pointerEvents: "none",
    padding: 8,
    borderRadius: 8,
    fontSize: 16,
    color: "#1e1e1e",
    backgroundColor: "#fff3bf",
  },
  // over the page, which would move under the pen if this took space
  warning: {
    position: "absolute",
    bottom: 48,
    alignSelf: "center",
    pointerEvents: "none",
    padding: 16,
    borderRadius: 8,
    fontSize: 18,
    fontWeight: "bold",
    color: "#ffffff",
    backgroundColor: "#c92a2a",
  },
});
