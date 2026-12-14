import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertTypeDefinitions } from "../type-definitions";

const GENERATES_TYPES = { scripts: { "type-defs": "build types" } };
const TYPES_ONLY = { types: "index.d.ts" };
const NO_TYPES = { scripts: { build: "build" } };

describe("assertTypeDefinitions", () => {
  let root: string;

  const write = (filePath: string, content: string) => {
    const fullPath = path.join(root, filePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
  };

  const addPackage = (
    name: string,
    source: object,
    dist?: object,
    distFiles: string[] = [],
  ) => {
    write(`packages/${name}/package.json`, JSON.stringify(source));
    if (dist) write(`dist/${name}/package.json`, JSON.stringify(dist));
    distFiles.forEach((file) => {
      write(`dist/${name}/${file}`, "");
    });
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "type-definitions-"));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true });
  });

  it("accepts generated types, types-only packages and packages without types", () => {
    addPackage(
      "generated",
      GENERATES_TYPES,
      { files: ["src", "/types"], types: "types/index.d.ts" },
      ["types/index.d.ts"],
    );
    addPackage(
      "types-only",
      TYPES_ONLY,
      { files: ["index.d.ts"], types: "./index.d.ts" },
      ["index.d.ts"],
    );
    addPackage("all-files", GENERATES_TYPES, { types: "types/index.d.ts" }, [
      "types/index.d.ts",
    ]);
    addPackage("css", NO_TYPES, { files: ["css"] });

    expect(() =>
      assertTypeDefinitions(
        ["generated", "types-only", "all-files", "css"],
        root,
      ),
    ).not.toThrow();
  });

  it("names every affected package and the command that fixes them", () => {
    addPackage("one", GENERATES_TYPES, { files: ["src"] });
    addPackage("two", TYPES_ONLY, { files: ["src"] });
    addPackage("css", NO_TYPES, { files: ["css"] });

    expect(() => assertTypeDefinitions(["one", "two", "css"], root)).toThrow(
      /Run "npm run build:packages" before publishing: one: no types field \| two: no types field$/,
    );
  });

  it("rejects a package that has not been built", () => {
    addPackage("one", GENERATES_TYPES);
    expect(() => assertTypeDefinitions(["one"], root)).toThrow(
      "one: not built",
    );
  });

  it.each(["src/index.ts", "src"])(
    "rejects a types field that does not name a file: %s",
    (types) => {
      addPackage("one", GENERATES_TYPES, { files: ["src"], types }, [
        "src/index.js",
      ]);
      expect(() => assertTypeDefinitions(["one"], root)).toThrow(
        `one: ${types} does not exist`,
      );
    },
  );

  it("rejects types that would be left out of the published package", () => {
    addPackage(
      "one",
      GENERATES_TYPES,
      { files: ["src", "type"], types: "types/index.d.ts" },
      ["types/index.d.ts"],
    );
    expect(() => assertTypeDefinitions(["one"], root)).toThrow(
      "one: types/index.d.ts is not included in files",
    );
  });
});
