/**
 * Completes the published package in dist/: its package.json (the command,
 * no dependencies: the app and the command are bundled) and docs.
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const distDir = path.join(packageRoot, "dist");

const { author, description, license, name, version } = JSON.parse(
  readFileSync(path.join(packageRoot, "package.json"), "utf8"),
);

const published = {
  name,
  version,
  description,
  author,
  license,
  type: "module",
  bin: { "vuu-explorer": "bin/vuu-explorer.js" },
  engines: { node: ">=22.12.0" },
  keywords: ["vuu", "finos", "data-grid", "real-time"],
  repository: {
    directory: "vuu-ui/tools/explorer",
    type: "git",
    url: "git+https://github.com/finos/vuu.git",
  },
};

writeFileSync(
  path.join(distDir, "package.json"),
  `${JSON.stringify(published, null, 2)}\n`,
);
for (const doc of ["README.md", "HOW-IT-WORKS.md"]) {
  copyFileSync(path.join(packageRoot, doc), path.join(distDir, doc));
}
