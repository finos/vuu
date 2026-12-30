import fs from "node:fs";
import path from "node:path";

const RELATIVE_IMPORT =
  /^\s*(?:import|export)\b[^"';]*["'](\.{1,2}\/[^"']+)["']|\bimport\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/gm;

const isFile = (filePath: string) =>
  fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;

/** `./Table.css` is emitted as a module, `Table.css.js` */
const isEmitted = (filePath: string) =>
  isFile(filePath) || isFile(`${filePath}.js`);

/** Relative imports, in the .js files of a folder, of files not in the build */
export const findMissingImports = (srcPath: string) =>
  fs
    .readdirSync(srcPath, { encoding: "utf8", recursive: true })
    .filter((file) => file.endsWith(".js"))
    .sort()
    .flatMap((file) => {
      const filePath = path.join(srcPath, file);
      const source = fs.readFileSync(filePath, "utf8");
      return Array.from(source.matchAll(RELATIVE_IMPORT))
        .map(([, specifier, dynamicSpecifier]) => specifier ?? dynamicSpecifier)
        .filter(
          (specifier) =>
            !isEmitted(path.resolve(path.dirname(filePath), specifier)),
        )
        .map((specifier) => `${file} imports ${specifier}`);
    });

/**
 * Throws if a built package imports a file that the build did not emit. The
 * build compiles each source file separately, so it does not notice.
 */
export const assertRelativeImports = (srcPath: string) => {
  const missing = findMissingImports(srcPath);
  if (missing.length > 0) {
    throw Error(
      `${srcPath} imports files that are not in the build: ${missing.join(" | ")}`,
    );
  }
};
