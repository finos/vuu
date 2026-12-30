import fs from "fs";
import path from "path";
import { createFolder, getCommandLineArg, readPackageJson } from "./utils.mjs";

const defaultConfig = {
  distPath: `../../dist`,
};

const indexDTS = "index.d.ts";

const LICENCE_PATH = "../../../LICENSE";

export default async function main(customConfig) {
  const config = {
    ...defaultConfig,
    ...customConfig,
  };

  const packageJson = readPackageJson();
  const { distPath: DIST_PATH } = config;

  const { name: scopedPackageName } = packageJson;

  const [, packageName] = scopedPackageName.split("/");

  const jsonOutput = getCommandLineArg("--json");
  const outdir = `${DIST_PATH}/${packageName}`;

  async function writePackageJSON() {
    return new Promise((resolve, reject) => {
      const {
        main,
        scripts,
        types,
        ...packageRest
      } = packageJson;

      const files = [indexDTS];
      // npm publishes a README whether or not files lists it
      if (fs.existsSync("README.md")) {
        fs.cpSync("README.md", `${outdir}/README.md`);
      }
      files.forEach((fileName) => {
        const filePath = fileName.replace(/^\//, "./");
        const outPath = `${outdir}/${fileName}`;
        fs.cp(filePath, outPath, { recursive: true }, (err) => {
          if (err) throw err;
        });
      });

      const newPackage = {
        ...packageRest,
        files,
      };

      newPackage.types = types;

      fs.writeFile(
        `${outdir}/package.json`,
        JSON.stringify(newPackage, null, 2),
        (err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        },
      );
    });
  }

  async function copyLicense() {
    return fs.copyFile(
      path.resolve(LICENCE_PATH),
      path.resolve(outdir, "LICENSE"),
      (err) => {
        if (err) {
          console.log("error copying LICENSE", {
            err,
          });
        }
      },
    );
  }

  createFolder(outdir);

  // Compose the list of async tasks we are going to run
  const buildTasks = [];

  buildTasks.push(copyLicense());

  await Promise.all(buildTasks).catch((e) => {
    console.log(e.message);
    process.exit(1);
  });

  const jsonResult = jsonOutput ? { name: scopedPackageName } : undefined;
  if (!jsonOutput) {
    console.log(`[${scopedPackageName}]`);
  }

  await writePackageJSON();

  if (jsonOutput && jsonResult) {
    console.log(JSON.stringify(jsonResult));
  }
}
