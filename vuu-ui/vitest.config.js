import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    dangerouslyIgnoreUnhandledErrors: true,
    include: [
      "packages/**/test/**/**.test.(js|ts|tsx)",
      "portal-examples/**/test/**/**.test.(js|ts|tsx)",
      "tools/portal-build-tool/test/**/*.test.ts",
      "scripts/test/**/*.test.ts",
      "tools/explorer/test/**/*.test.ts",
    ],
    environment: "happy-dom",
    // Vitest empties stylesheets, except those imported to be read as text.
    css: { include: [/\.css\?raw$/] },
  },
});
