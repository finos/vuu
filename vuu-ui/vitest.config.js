import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    dangerouslyIgnoreUnhandledErrors: true,
    include: [
      "packages/**/test/**/**.test.(js|ts|tsx)",
      "tools/explorer/test/**/*.test.ts",
    ],
    environment: "happy-dom",
  },
});
