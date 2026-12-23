import fs from "fs";
import os from "os";
import path from "path";
import { afterAll, describe, expect, it } from "vitest";
import {
  findSourceFiles,
  parseExampleExports,
  parseLocalImports,
} from "../scripts/example-exports";
import { resolveWithin } from "../scripts/safe-path";

const localImportsOf = (source: string) =>
  Object.fromEntries(
    parseExampleExports("Test.examples.tsx", source).map(
      ({ componentName, localImports }) => [componentName, localImports],
    ),
  );

describe("parseExampleExports localImports", () => {
  const source = `import { Table } from "@vuu-ui/vuu-table";
import { PageA, PageB } from "./pages/Pages";
import Default from "./Default";
import * as helpers from "../helpers";
import type { Config } from "./config";
import { unused } from "./unused";
import "./Examples.css";

const Wrapper = ({ children }) => <div className={helpers.cls}>{children}</div>;

export const First = () => <PageA />;

export const Second = () => (
  <Wrapper>
    <Default />
  </Wrapper>
);

export const Third = (props: Config) => <Table {...props} />;

export const Fourth = () => <First />;

export const Fifth = () => <div title={window.PageB} />;
`;
  const imports = localImportsOf(source);

  it("lists the relative imports an example uses, with side effect imports", () => {
    expect(imports.First).toEqual(["./pages/Pages", "./Examples.css"]);
  });
  it("follows declarations local to the examples file", () => {
    expect(imports.Second).toEqual([
      "./Default",
      "../helpers",
      "./Examples.css",
    ]);
    expect(imports.Fourth).toEqual(["./pages/Pages", "./Examples.css"]);
  });
  it("includes type imports and ignores package imports", () => {
    expect(imports.Third).toEqual(["./config", "./Examples.css"]);
  });
  it("ignores property names that match an imported name", () => {
    expect(imports.Fifth).toEqual(["./Examples.css"]);
  });
});

describe("parseLocalImports", () => {
  it("lists relative imports and re-exports in source order, once each", () => {
    const source = `import { a } from "./a";
import { b } from "react";
export { c } from "../c";
export * from "./d";
import { a2 } from "./a";
import "./styles.css";
export const e = 1;
`;
    expect(parseLocalImports("module.ts", source)).toEqual([
      "./a",
      "../c",
      "./d",
      "./styles.css",
    ]);
  });
});

describe("findSourceFiles", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "example-source-files-"));
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

  const root = path.join(tmp, "src/examples");
  const write = (relativePath: string, text = "") => {
    const file = resolveWithin(tmp, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };

  write("src/shared.ts", "export const shared = 1;");
  write(
    "src/examples/Area/Page.examples.tsx",
    'import { Page } from "./page/Page";',
  );
  write(
    "src/examples/Area/page/Page.tsx",
    `import { Layout } from "./Layout";
import { useThing } from "./hooks";
import { shared } from "../../../shared";
import { examples } from "../Page.examples";
import "./Page.css";`,
  );
  write(
    "src/examples/Area/page/Layout.tsx",
    'import { Page } from "./Page";\nimport { Missing } from "./Missing";',
  );
  write(
    "src/examples/Area/page/hooks/index.ts",
    'import { config } from "../config";',
  );
  write("src/examples/Area/page/config.ts", 'import { x } from "@scope/pkg";');
  write("src/examples/Area/page/Page.css", '@import "./never-read.css";');

  const examplesFile = path.join(root, "Area/Page.examples.tsx");

  it("follows relative imports breadth first, within the root", () => {
    expect(findSourceFiles(examplesFile, ["./page/Page"], root)).toEqual(
      [
        "Area/page/Page.tsx",
        "Area/page/Layout.tsx",
        "Area/page/hooks/index.ts",
        "Area/page/Page.css",
        "Area/page/config.ts",
      ].map((file) => resolveWithin(root, file)),
    );
  });

  it("is empty when the example imports nothing local", () => {
    expect(findSourceFiles(examplesFile, [], root)).toEqual([]);
  });

  it("keeps the ./ prefix of a relative examples file path", () => {
    const cwd = process.cwd();
    process.chdir(tmp);
    try {
      expect(
        findSourceFiles(
          "./src/examples/Area/Page.examples.tsx",
          ["./page/config"],
          "./src/examples",
        ),
      ).toEqual(["./src/examples/Area/page/config.ts"]);
    } finally {
      process.chdir(cwd);
    }
  });
});
