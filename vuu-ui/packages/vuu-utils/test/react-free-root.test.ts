import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The root entry of vuu-utils must run without React, so that packages like
 * vuu-data-remote can be used by apps that do not install it. React code
 * lives in src/react, published as @vuu-ui/vuu-utils/react. Elsewhere, React
 * and dnd-kit may be imported for types only.
 */

const SRC = path.resolve(__dirname, "../src");
const REACT_DIR = path.join(SRC, "react");
const TESTS_DIR = path.join(SRC, "__tests__");

const REACT_MODULE = /^(react|react-dom)(\/.*)?$|^@dnd-kit\//;

const IMPORT_OR_EXPORT_FROM =
  /\b(import|export)\s+(type\s+)?([^;]*?)\s*from\s*["']([^"']+)["']/g;
const SIDE_EFFECT_IMPORT = /\bimport\s*["']([^"']+)["']/g;

const listSourceFiles = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entryPath === REACT_DIR || entryPath === TESTS_DIR
        ? []
        : listSourceFiles(entryPath);
    }
    return /\.(ts|tsx|js)$/.test(entry.name) && !entry.name.endsWith(".d.ts")
      ? [entryPath]
      : [];
  });

/** True if every name in `{ ... }` is marked `type`. */
const onlyTypeSpecifiers = (clause: string) => {
  const braces = clause.match(/^\{([^}]*)\}$/);
  if (!braces) return false;
  const specifiers = braces[1]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return (
    specifiers.length > 0 && specifiers.every((s) => s.startsWith("type "))
  );
};

const runtimeReactImports = (source: string) => {
  const found: string[] = [];
  for (const [statement, , typeOnly, clause, moduleName] of source.matchAll(
    IMPORT_OR_EXPORT_FROM,
  )) {
    if (
      REACT_MODULE.test(moduleName) &&
      !typeOnly &&
      !onlyTypeSpecifiers(clause.trim())
    ) {
      found.push(statement.replace(/\s+/g, " "));
    }
  }
  for (const [statement, moduleName] of source.matchAll(SIDE_EFFECT_IMPORT)) {
    if (REACT_MODULE.test(moduleName)) {
      found.push(statement);
    }
  }
  return found;
};

describe("vuu-utils root entry", () => {
  const files = listSourceFiles(SRC);

  it("has no JSX outside src/react", () => {
    const tsxFiles = files
      .filter((file) => file.endsWith(".tsx"))
      .map((file) => path.relative(SRC, file));
    expect(tsxFiles).toEqual([]);
  });

  it("imports React and dnd-kit for types only outside src/react", () => {
    const offenders = files.flatMap((file) =>
      runtimeReactImports(fs.readFileSync(file, "utf8")).map(
        (statement) => `${path.relative(SRC, file)}: ${statement}`,
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe("runtimeReactImports", () => {
  it("allows type-only imports", () => {
    expect(
      runtimeReactImports(`import type { ReactNode } from "react";`),
    ).toEqual([]);
    expect(
      runtimeReactImports(
        `import { type ReactNode, type RefObject } from "react";`,
      ),
    ).toEqual([]);
  });

  it("finds runtime imports and re-exports", () => {
    expect(
      runtimeReactImports(`import { useRef, type RefObject } from "react";`),
    ).toHaveLength(1);
    expect(runtimeReactImports(`import React from "react";`)).toHaveLength(1);
    expect(
      runtimeReactImports(`export { useDraggable } from "@dnd-kit/react";`),
    ).toHaveLength(1);
    expect(runtimeReactImports(`import "react-dom/client";`)).toHaveLength(1);
  });

  it("ignores other modules", () => {
    expect(
      runtimeReactImports(`import { createStore } from "react-redux-ish";`),
    ).toEqual([]);
  });
});
