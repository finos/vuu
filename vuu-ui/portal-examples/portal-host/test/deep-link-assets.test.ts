import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createPortalBuildPlan,
  loadPortalBuildConfig,
} from "../../../tools/portal-build-tool/src/config.js";

describe("portal host deep-link assets", () => {
  it("are root-relative in both host modes", () => {
    const config = loadPortalBuildConfig(
      path.resolve("portal-examples/portal-host/portal-build.json"),
    );
    for (const mode of ["remote", "local"] as const) {
      expect(createPortalBuildPlan(config, mode).assetPrefix).toBe("/");
    }
    const html = readFileSync(
      path.join(config.root, "public/index.html"),
      "utf8",
    );
    expect(html).toContain('rel="manifest" href="/manifest.json"');
    expect(html).toContain(
      'rel="icon" type="image/svg+xml" href="/vuu-icon.svg"',
    );
  });
});
