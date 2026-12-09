import { defineConfig } from "vite";

/** Builds the vuu-explorer command to dist/bin/vuu-explorer.js, for Node. */
export default defineConfig({
  publicDir: false,
  build: {
    emptyOutDir: false,
    outDir: "dist/bin",
    rolldownOptions: {
      output: {
        banner: "#!/usr/bin/env node",
        entryFileNames: "vuu-explorer.js",
      },
    },
    ssr: "cli/main.ts",
    target: "node22",
  },
});
