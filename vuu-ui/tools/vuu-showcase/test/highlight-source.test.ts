import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, describe, expect, it } from "vitest";
import {
  resolveSourcePath,
  sourceLang,
  sourceUrl,
  writeHighlightedSources,
} from "../scripts/highlight-source";

describe("writeHighlightedSources", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "highlight-source-"));
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  it("writes each source under outDir at its source url", async () => {
    const showcaseDir = path.join(tmp, "showcase");
    const outDir = path.join(tmp, "out");
    const examplePath = "./src/examples/Table/Misc.examples.tsx";
    const file = path.join(showcaseDir, examplePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "export const A = () => null;\n");

    const count = await writeHighlightedSources(
      [examplePath],
      showcaseDir,
      outDir,
    );

    expect(count).toBe(1);
    const target = path.join(outDir, sourceUrl(examplePath));
    expect(target.startsWith(outDir + path.sep)).toBe(true);
    const { lines } = JSON.parse(fs.readFileSync(target, "utf8"));
    expect(lines.length).toBeGreaterThan(0);
  });
});

describe("resolveSourcePath", () => {
  const showcaseDir = path.join(os.tmpdir(), "showcase");
  it("resolves any ts, tsx or css file within src/examples", () => {
    for (const file of [
      "src/examples/Table/Misc.examples.tsx",
      "src/examples/Table/limits/Page.tsx",
      "src/examples/Table/limits/config.ts",
      "src/examples/Table/limits/Page.css",
    ]) {
      expect(resolveSourcePath(showcaseDir, file)).toBe(
        path.join(showcaseDir, file),
      );
    }
  });
  it("rejects other files and paths outside src/examples", () => {
    for (const file of [
      "src/examples/Table/data.json",
      "src/features/Feature.tsx",
      "src/examples/../features/Feature.tsx",
      "package.json",
    ]) {
      expect(resolveSourcePath(showcaseDir, file)).toBeUndefined();
    }
  });
});

describe("sourceLang", () => {
  it("highlights by file extension", () => {
    expect(sourceLang("a/Page.tsx")).toBe("tsx");
    expect(sourceLang("a/config.ts")).toBe("typescript");
    expect(sourceLang("a/Page.css")).toBe("css");
  });
});
