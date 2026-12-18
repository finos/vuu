import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    dangerouslyIgnoreUnhandledErrors: true,
    include: [
      "packages/**/test/**/**.test.(js|ts|tsx)",
      "portal-examples/**/test/**/**.test.(js|ts|tsx)",
      "tools/portal-build-tool/test/**/**.test.(js|ts|tsx)",
      "scripts/test/**/*.test.ts",
      "tools/explorer/test/**/*.test.ts",
    ],
    environment: "happy-dom",
  },
});
