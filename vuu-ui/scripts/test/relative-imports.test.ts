import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  assertRelativeImports,
  findMissingImports,
} from "../relative-imports";

describe("relative imports of a built package", () => {
  let srcPath: string;

  const write = (file: string, source = "") => {
    const filePath = path.join(srcPath, file);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, source);
  };

  beforeEach(() => {
    srcPath = fs.mkdtempSync(path.join(os.tmpdir(), "vuu-imports-"));
  });
  afterEach(() => {
    fs.rmSync(srcPath, { recursive: true });
  });

  it("accepts imports of emitted files, css modules and packages", () => {
    write("table/Table.css.js");
    write("utils.js");
    write(
      "table/Table.js",
      `import React from "react";
import css from "./Table.css";
import {
  a,
  b
} from "../utils.js";
export * from "../utils.js";
const lazy = () => import("../utils.js");`,
    );
    expect(() => assertRelativeImports(srcPath)).not.toThrow();
  });

  it("reports every kind of import of a file that was not emitted", () => {
    write(
      "index.js",
      `import data from "./data.js";
import "./side-effect.js";
export { x } from "./x.js";
const lazy = () => import("./lazy.js");`,
    );
    expect(findMissingImports(srcPath)).toEqual([
      "index.js imports ./data.js",
      "index.js imports ./side-effect.js",
      "index.js imports ./x.js",
      "index.js imports ./lazy.js",
    ]);
    expect(() => assertRelativeImports(srcPath)).toThrow("./data.js");
  });
});
