// Converts the website's fonts (split WOFF2 files) to TTF, which Skia loads,
// into assets/fonts, with `files.json` (the files of each family) and
// `assets.ts` (the files for Metro). Run after the website's fonts change:
//   node scripts/convertFonts.mjs
// Uses the website's own wawoff2 from the repo root.
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const fonts = path.join(app, "../../packages/excalidraw/fonts");
const out = path.join(app, "assets/fonts");
const { decompress } = createRequire(path.join(app, "../../package.json"))(
  "wawoff2",
);

/** family (as in FONT_FAMILY): [folder in packages/excalidraw/fonts, name here] */
const FAMILIES = {
  Excalifont: ["Excalifont", "Excalifont"],
  Virgil: ["Virgil", "Virgil"],
  Nunito: ["Nunito", "Nunito"],
  "Lilita One": ["Lilita", "LilitaOne"],
  "Comic Shanns": ["ComicShanns", "ComicShanns"],
  Cascadia: ["Cascadia", "Cascadia"],
  Assistant: ["Assistant", "Assistant"],
};

for (const file of readdirSync(out)) {
  if (file.endsWith(".ttf")) {
    rmSync(path.join(out, file));
  }
}
mkdirSync(out, { recursive: true });
const families = {};
for (const [family, [folder, name]] of Object.entries(FAMILIES)) {
  const files = readdirSync(path.join(fonts, folder))
    .filter((file) => file.endsWith(".woff2"))
    .sort();
  families[family] = [];
  for (const [i, file] of files.entries()) {
    const ttf = await decompress(readFileSync(path.join(fonts, folder, file)));
    families[family].push(`${name}-${i}.ttf`);
    writeFileSync(path.join(out, `${name}-${i}.ttf`), ttf);
  }
}
writeFileSync(
  path.join(out, "files.json"),
  `${JSON.stringify(families, null, 2)}\n`,
);
const assets = Object.values(families)
  .flat()
  .map((file) => `  "${file}": require("./${file}"),`);
writeFileSync(
  path.join(out, "assets.ts"),
  `// made by scripts/convertFonts.mjs\nexport const FONT_ASSETS: Record<string, number> = {\n${assets.join("\n")}\n};\n`,
);
