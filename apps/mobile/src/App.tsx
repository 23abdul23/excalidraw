import { Canvas, Path } from "react-native-skia";

import { elementToPath, strokeToElement } from "./strokes";

const path = elementToPath(strokeToElement());

export const App = () => (
  <Canvas style={{ flex: 1 }}>
    <Path path={path} color="#1e1e1e" />
  </Canvas>
);
