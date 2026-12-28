import { defineConfig } from "vitest/config";

// run with the repo's own vitest (see `test` in package.json)
export default defineConfig({
  resolve: { conditions: ["excalidraw-source"] },
  test: { environment: "node" },
});
