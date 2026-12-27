import fs from "fs";

export const readPackageJson = (path = "package.json") => readJson(path);

type PackageExports = {
  ".": {
    import: string;
  };
  [subpath: string]: {
    import: string;
  };
};

type Json = {
  /** In a source package.json, the source file of each entry point. */
  exports?: PackageExports | Record<string, string>;
  files?: string[];
  main?: string;
  name: string;
  /** Exports of the published package beyond "." and "./style". */
  publishExports?: Record<string, { import: string }>;
  style?: string;
  [key: string]: unknown;
};

export const readJson = (path: string) => {
  const rawdata = fs.readFileSync(path);
  return JSON.parse(rawdata.toString()) as Json;
};

/** The built file for each source file named in `exports`. */
const builtExports = (sourceExports: Record<string, string> = {}) =>
  Object.fromEntries(
    Object.entries(sourceExports).map(([subpath, sourceFile]) => [
      subpath,
      { import: sourceFile.replace(/\.tsx?$/, ".js") },
    ]),
  );

export async function writePackageJSON(
  packageJson: Json,
  outdir: string,
  readmePath: string,
  additionalFiles: string[] = [],
): Promise<void> {
  return new Promise((resolve, reject) => {
    const {
      exports: sourceExports,
      files: filesFromPackageJson = [],
      name: scopedPackageName,
      publishExports,
      style,
      ...packageRest
    } = packageJson;

    const files = [readmePath];
    const filesToPublish = filesFromPackageJson.concat(files);

    filesToPublish.forEach((fileName) => {
      const filePath = fileName.replace(/^\//, "./");
      const outPath = `${outdir}/${fileName}`;
      fs.cp(filePath, outPath, { recursive: true }, (err) => {
        if (err) throw err;
      });
    });

    const exports: PackageExports = {
      ".": { import: "./src/index.js" },
      ...builtExports(sourceExports as Record<string, string>),
      ...publishExports,
    };

    if (style) {
      exports['./style'] = { import: style };
    }

    const newPackage: Json = {
      ...packageRest,
      files: filesToPublish.concat(additionalFiles, ["src"]),
      exports,
      main: "./src/index.js",
      module: "./src/index.js",
      name: scopedPackageName,
      style,
      type: "module",
    };

    fs.writeFile(
      `${outdir}/package.json`,
      JSON.stringify(newPackage, null, 2),
      (err) => {
        if (err) reject(err);
        else resolve();
      },
    );
  });
}
