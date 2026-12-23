import fs from "fs";
import path from "path";
import { createHighlighter, type Highlighter } from "shiki";
import { resolveWithin } from "./safe-path.ts";

import {
  type HighlightedSource,
  SOURCE_URL_PREFIX,
  sourceUrl,
} from "../src/showcase-main/example/source-url.ts";

export { type HighlightedSource, SOURCE_URL_PREFIX, sourceUrl };

const LIGHT_THEME = "github-light";
const DARK_THEME = "github-dark";

let highlighter: Promise<Highlighter> | undefined;
const getHighlighter = () =>
  (highlighter ??= createHighlighter({
    langs: ["css", "tsx", "typescript"],
    themes: [LIGHT_THEME, DARK_THEME],
  }));

const SOURCE_LANGS: Record<string, string> = {
  ".css": "css",
  ".ts": "typescript",
  ".tsx": "tsx",
};

/** The highlighter language for a source file, by its extension */
export const sourceLang = (filePath: string) =>
  SOURCE_LANGS[path.extname(filePath)] ?? "tsx";

export const highlightSource = async (
  code: string,
  lang = "tsx",
): Promise<HighlightedSource> => {
  const { codeToTokens } = await getHighlighter();
  const { tokens } = codeToTokens(code, {
    defaultColor: false,
    lang,
    themes: { dark: DARK_THEME, light: LIGHT_THEME },
  });
  const styles: HighlightedSource["styles"] = [];
  const styleIndex = new Map<string, number>();
  const lines = tokens.map((line) =>
    line.map<[string, number]>(({ content, fontStyle = 0, htmlStyle }) => {
      const style = (htmlStyle ?? {}) as Record<string, string>;
      const light = style["--shiki-light"] ?? "";
      const dark = style["--shiki-dark"] ?? "";
      const key = `${light}|${dark}|${fontStyle}`;
      let index = styleIndex.get(key);
      if (index === undefined) {
        index = styles.push([light, dark, fontStyle]) - 1;
        styleIndex.set(key, index);
      }
      return [content, index];
    }),
  );
  return { lines, styles };
};

/** An examples file or any other source file an example may use */
const isExampleSource = (relativePath: string) =>
  relativePath.startsWith("src/examples/") &&
  Object.hasOwn(SOURCE_LANGS, path.posix.extname(relativePath)) &&
  !relativePath.split("/").includes("..");

/**
 * Resolves a source url path (without prefix and .json suffix) to a source
 * file within the showcase examples folder, undefined if it is not one.
 */
export const resolveSourcePath = (showcaseDir: string, urlPath: string) => {
  const relativePath = path.posix.normalize(decodeURIComponent(urlPath));
  if (isExampleSource(relativePath)) {
    return resolveWithin(showcaseDir, relativePath);
  }
};

/**
 * Writes the highlighted source of every example source file, examples files
 * and the files they use, to outDir
 */
export const writeHighlightedSources = async (
  examplePaths: Iterable<string>,
  showcaseDir: string,
  outDir: string,
) => {
  let count = 0;
  for (const examplePath of examplePaths) {
    const filePath = resolveWithin(showcaseDir, examplePath);
    const code = fs.readFileSync(filePath, "utf8");
    // the url is root-relative, strip the leading / so it resolves under outDir
    const target = resolveWithin(
      outDir,
      sourceUrl(examplePath).replace(/^\/+/, ""),
    );
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(
      target,
      JSON.stringify(await highlightSource(code, sourceLang(filePath))),
    );
    count += 1;
  }
  return count;
};
