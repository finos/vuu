#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { removePalette } from "./remove-palette.ts";

const { values } = parseArgs({
  options: {
    entry: { type: "string", short: "e" },
    out: { type: "string", short: "o" },
    "theme-class": { type: "string", short: "c" },
  },
});

const { entry, out, "theme-class": themeClass } = values;
if (!entry || !out || !themeClass) {
  console.error(
    "usage: remove-palette-cli --entry <theme-next.css> --theme-class <my-theme> --out <folder>",
  );
  process.exit(1);
}
if (fs.existsSync(out) && fs.readdirSync(out).length > 0) {
  console.error(
    `[remove-palette] ${out} is not empty. The theme is a starting point to edit, so it is not overwritten.`,
  );
  process.exit(1);
}

const { files, removed } = removePalette({ entry, themeClass });
for (const [file, css] of Object.entries(files)) {
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, css);
}
console.log(
  `[remove-palette] ${removed} palette tokens removed, ${Object.keys(files).length} files => ${out}`,
);
