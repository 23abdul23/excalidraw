import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// run with the repo's own vitest (see `test` in package.json)
export default defineConfig({
  resolve: {
    conditions: ["excalidraw-source"],
    // (see src/types/restore.d.ts)
    alias: {
      "excalidraw-restore": fileURLToPath(
        new URL("../../packages/excalidraw/data/restore.ts", import.meta.url),
      ),
    },
  },
  test: { environment: "node" },
});
