import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useDerivedValue,
  useEvent,
  useSharedValue,
} from "react-native-reanimated";
import { Canvas, Group, Path } from "react-native-skia";

import { PenView } from "../modules/pen";

import { getStrokePath } from "./strokePath";
import { getBrushWidth, INK_COLOR, strokeToElement } from "./strokes";

import type { PagePosition, PenViewRef } from "../modules/pen";
import type { ExcalidrawFreeDrawElement } from "@excalidraw/element/types";

const AnimatedPenView = Animated.createAnimatedComponent(PenView);

export const App = () => {
  const penRef = useRef<PenViewRef>(null);
  const [elements, setElements] = useState<ExcalidrawFreeDrawElement[]>([]);

  const position = useSharedValue<PagePosition>({
    x: 0,
    y: 0,
    scale: 1,
    isMoving: false,
  });
  const onViewChange = useEvent<PagePosition>(
    ({ x, y, scale, isMoving }) => {
      "worklet";
      position.value = { x, y, scale, isMoving };
    },
    ["onViewChange"],
  );
  const transform = useDerivedValue(() => {
    const { x, y, scale } = position.value;
    return [{ translateX: x }, { translateY: y }, { scale }];
  });

  return (
    <View style={StyleSheet.absoluteFill}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group transform={transform}>
          {elements.map((element) => (
            <Path
              key={element.id}
              path={getStrokePath(element)}
              color={INK_COLOR}
            />
          ))}
        </Group>
      </Canvas>
      <AnimatedPenView
        ref={penRef}
        style={StyleSheet.absoluteFill}
        brushWidth={getBrushWidth(false)}
        pressurePen={false}
        pageWidth={1000}
        pageHeight={4000}
        onStroke={({ nativeEvent: { id, points } }) => {
          setElements((prev) => [...prev, strokeToElement(points, false)]);
          penRef.current?.release(id);
        }}
        onViewChange={onViewChange}
      />
    </View>
  );
};
