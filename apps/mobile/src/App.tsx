import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useDerivedValue,
  useEvent,
  useSharedValue,
} from "react-native-reanimated";
import { Canvas, createPicture, Picture } from "react-native-skia";
import { scheduleOnRN } from "react-native-worklets";

import { PenView } from "../modules/pen";

import { reportError } from "./errors";
import { generateStrokes } from "./generatedPage";
import { BAND_HEIGHT, drawPage, PAGE_WIDTH, PageCache } from "./pageCache";
import { getStrokePath } from "./strokePath";
import { getBrushWidth, isErased, strokeToElement } from "./strokes";
import { TestPanel } from "./TestPanel";

import type { PagePosition, PenStroke, PenViewRef } from "../modules/pen";
import type { Layer, Stroke } from "./pageCache";
import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

const AnimatedPenView = Animated.createAnimatedComponent(PenView);

type Item = Stroke & { element: ExcalidrawFreeDrawElement };

const toItem = (element: ExcalidrawFreeDrawElement): Item => {
  const path = getStrokePath(element);
  const { x, y, width, height } = path.getBounds();
  return {
    element,
    path,
    bounds: { left: x, top: y, right: x + width, bottom: y + height },
  };
};

export const App = () => {
  const penRef = useRef<PenViewRef>(null);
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

  const items = useRef(new Set<Item>());
  const saved = useRef({ strokes: 0, points: 0 });

  // an empty screen follows the content; in steps, as a change costs a redraw
  const pageHeight =
    (Math.ceil(contentBottom / BAND_HEIGHT) + 1) * BAND_HEIGHT + size.height;

  useEffect(() => {
    cache.setView({ ...size, pageHeight });
  }, [cache, size, pageHeight]);

  const add = (newItems: Item[]) => {
    newItems.forEach((item) => items.current.add(item));
    cache.add(newItems);
    const bottom = Math.max(...newItems.map(({ bounds }) => bounds.bottom));
    setContentBottom((prev) => Math.max(prev, bottom));
  };

  const remove = (oldItems: Item[]) => {
    oldItems.forEach((item) => items.current.delete(item));
    cache.remove(oldItems);
  };

  const generation = useRef(0);

  const clear = () => {
    generation.current++;
    remove([...items.current]);
    setContentBottom(0);
  };

  // a few at a time, from the top, so that writing is possible meanwhile
  const generate = () => {
    const current = ++generation.current;
    const strokes = generateStrokes();
    const addNext = () => {
      if (current !== generation.current || !strokes.length) {
        return;
      }
      add(strokes.splice(0, 20).map((s) => toItem(strokeToElement(s, false))));
      setTimeout(addNext, 0);
    };
    addNext();
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(generate, []);

  const onStroke = ({ id, points, erase }: PenStroke) => {
    if (erase) {
      remove([...items.current].filter((i) => isErased(i.element, points)));
      return;
    }
    const element = strokeToElement(points, hasPressure);
    add([toItem(element)]);
    saved.current.strokes++;
    saved.current.points += element.points.length;
    penRef.current?.release(id).catch(reportError);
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

  return (
    <View
      style={styles.fill}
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
        brushWidth={getBrushWidth(hasPressure)}
        pressurePen={hasPressure}
        pageWidth={PAGE_WIDTH}
        pageHeight={pageHeight}
        onStroke={({ nativeEvent }) => onStroke(nativeEvent)}
        onViewChange={onViewChange}
      />
      <TestPanel
        penRef={penRef}
        getSaved={() => ({ ...saved.current, onPage: items.current.size })}
        hasPressure={hasPressure}
        onTogglePressure={() => setHasPressure(!hasPressure)}
        onClear={clear}
        onGenerate={generate}
        onReset={() => {
          saved.current = { strokes: 0, points: 0 };
          penRef.current?.resetStats().catch(reportError);
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
