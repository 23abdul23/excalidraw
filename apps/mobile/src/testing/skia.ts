// For tests: real Skia, compiled to WebAssembly and drawing on the CPU, with
// the app's fonts. Use as
//   vi.mock("react-native-skia", () => import("./testing/skia").then((m) => m.loadSkia()));
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const loadSkia = async () => {
  const requireHere = createRequire(import.meta.url);
  const root = requireHere
    .resolve("react-native-skia/package.json")
    .replace("package.json", "");
  const requireSkia = createRequire(`${root}package.json`);
  const init = requireSkia("canvaskit-wasm/bin/full/canvaskit");
  const { JsiSkApi } = requireSkia(`${root}lib/commonjs/skia/web`);
  const types = requireSkia(`${root}lib/commonjs/skia/types`);
  return { ...types, Skia: JsiSkApi(await init()) };
};

/** registers the app's fonts, as the app does when it starts */
export const loadFonts = async () => {
  const { Skia } = await import("react-native-skia");
  const { registerFonts } = await import("../render/text");
  registerFonts((file) =>
    Skia.Data.fromBytes(
      new Uint8Array(
        readFileSync(
          path.join(
            fileURLToPath(import.meta.url),
            "../../../assets/fonts",
            file,
          ),
        ),
      ),
    ),
  );
};
