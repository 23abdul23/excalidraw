const fs = require("fs");
const path = require("path");

const { getDefaultConfig } = require("expo/metro-config");

const repo = path.resolve(__dirname, "../..");
const config = getDefaultConfig(__dirname);
const RESTORE = path.join(repo, "packages/excalidraw/data/restore.ts");
const LASSO = path.join(repo, "packages/excalidraw/lasso/utils.ts");
const SNAPPING = path.join(repo, "packages/excalidraw/snapping.ts");
const SVG = path.join(repo, "packages/excalidraw/renderer/staticSvgScene.ts");
const SLOPPY = path.join(repo, "packages/sloppy/src/index.ts");
const ENCODE = path.join(repo, "packages/excalidraw/data/encode.ts");
const SYSTEM_DESIGN = path.join(
  repo,
  "excalidraw-app/data/systemDesign/components.ts",
);
const CHARTS = path.join(repo, "packages/excalidraw/charts/index.ts");

config.watchFolders = [
  path.join(repo, "packages"),
  // (the System Design components, SD02)
  path.join(repo, "excalidraw-app/data/systemDesign"),
  path.join(repo, "excalidraw-app/node_modules"),
  path.join(repo, "node_modules/.pnpm"),
];

// use the engine's sources instead of its builds
config.resolver.unstable_conditionNames = [
  "excalidraw-source",
  ...config.resolver.unstable_conditionNames,
];

config.resolver.resolveRequest = (context, name, platform) => {
  // (see src/types/restore.d.ts)
  if (name === "excalidraw-restore") {
    return { type: "sourceFile", filePath: RESTORE };
  }
  if (name === "excalidraw-lasso") {
    return { type: "sourceFile", filePath: LASSO };
  }
  if (name === "excalidraw-snapping") {
    return { type: "sourceFile", filePath: SNAPPING };
  }
  if (name === "excalidraw-svg") {
    return { type: "sourceFile", filePath: SVG };
  }
  if (name === "excalidraw-sloppy") {
    return { type: "sourceFile", filePath: SLOPPY };
  }
  if (name === "excalidraw-encode") {
    return { type: "sourceFile", filePath: ENCODE };
  }
  if (name === "excalidraw-system-design") {
    return { type: "sourceFile", filePath: SYSTEM_DESIGN };
  }
  if (name === "excalidraw-charts") {
    return { type: "sourceFile", filePath: CHARTS };
  }
  // the engine's `exports` map subpaths to .js names, while the files are .ts
  const subpath = /^@excalidraw\/([^/]+)\/(.+)$/.exec(name);
  if (subpath) {
    const [, pkg, file] = subpath;
    const filePath = path.join(repo, "packages", pkg, "src", `${file}.ts`);
    if (fs.existsSync(filePath)) {
      return { type: "sourceFile", filePath };
    }
  }
  // nanoid's default version needs Node's crypto
  if (name === "nanoid") {
    return context.resolveRequest(
      { ...context, unstable_conditionNames: ["browser", "import"] },
      name,
      platform,
    );
  }
  return context.resolveRequest(context, name, platform);
};

module.exports = config;
