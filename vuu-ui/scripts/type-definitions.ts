import fs from "node:fs";
import path from "node:path";

type SourceManifest = {
  scripts?: Record<string, string>;
  types?: string;
};

type DistManifest = {
  files?: string[];
  types?: string;
};

const readManifest = <T>(packagePath: string) => {
  const filePath = path.join(packagePath, "package.json");
  return fs.existsSync(filePath)
    ? (JSON.parse(fs.readFileSync(filePath, "utf8")) as T)
    : undefined;
};

/**
 * A package has type definitions if it generates them with a type-defs script,
 * or is a types-only package, whose source manifest names its .d.ts file.
 */
const shouldHaveTypes = ({ scripts, types }: SourceManifest) =>
  scripts?.["type-defs"] !== undefined || types !== undefined;

const normalize = (filePath: string) =>
  path.posix.normalize(filePath).replace(/^\/|\/$/g, "");

/**
 * Handles the file and folder names used in our manifests. Glob patterns are
 * not expanded, so a file matched only by a pattern is treated as excluded.
 */
const isPublished = (filePath: string, files?: string[]) =>
  files === undefined ||
  files.map(normalize).some((entry) => {
    const file = normalize(filePath);
    return file === entry || file.startsWith(`${entry}/`);
  });

const findProblem = (distPath: string) => {
  const manifest = readManifest<DistManifest>(distPath);
  if (!manifest) return "not built";
  const { files, types } = manifest;
  if (!types) return "no types field";
  if (
    !fs
      .statSync(path.join(distPath, types), { throwIfNoEntry: false })
      ?.isFile()
  )
    return `${types} does not exist`;
  if (!isPublished(types, files)) return `${types} is not included in files`;
  return undefined;
};

/**
 * Throws if the built output of any package that should have type definitions
 * would be published without them.
 *
 * @param rootPath the folder that contains packages and dist
 */
export const assertTypeDefinitions = (
  packageNames: readonly string[],
  rootPath = ".",
) => {
  const problems = packageNames.flatMap((packageName) => {
    const source = readManifest<SourceManifest>(
      path.join(rootPath, "packages", packageName),
    );
    if (!source) return [`${packageName}: no source package.json`];
    if (!shouldHaveTypes(source)) return [];
    const problem = findProblem(path.join(rootPath, "dist", packageName));
    return problem ? [`${packageName}: ${problem}`] : [];
  });

  if (problems.length > 0) {
    throw Error(
      `Type definitions are missing from the build output. Run "npm run build:packages" before publishing: ${problems.join(
        " | ",
      )}`,
    );
  }
};
