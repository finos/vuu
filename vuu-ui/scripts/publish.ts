/**
 * Publish all packages, optionally using a prerelease npm dist-tag:
 *   npm run pub -- --tag alpha
 *   npm run pub -- --tag beta
 *
 * Check versions separately:
 *   npm run version-check
 *
 * Add --verbose to print complete command output when a command fails.
 */
import { execWait } from "./utils.ts";
import { readJson } from "./package-json.ts";
import fs from "node:fs";
import { packages, type PackageName } from "./publishable-packages.ts";
import { assertTypeDefinitions } from "./type-definitions.ts";

const registry = "https://registry.npmjs.org";

type PackageManifest = {
  name: string;
  version: string;
};

const getArgument = (name: string, expectsValue = false) => {
  const args = process.argv.slice(2);
  const argument = args.find(
    (value) => value === name || value.startsWith(`${name}=`),
  );
  if (!argument) return undefined;
  if (!expectsValue) return argument;
  if (argument.startsWith(`${name}=`)) return argument.slice(name.length + 1);
  const index = args.indexOf(argument);
  return args[index + 1];
};

const verbose = getArgument("--verbose") !== undefined;
const publishTag = getArgument("--tag", true);

if (publishTag && !["alpha", "beta"].includes(publishTag)) {
  throw Error(`Unsupported publish tag "${publishTag}". Use alpha or beta.`);
}

const readManifest = (filePath: string) =>
  readJson(filePath) as PackageManifest;

const readDistVersion = (packageName: PackageName) => {
  const filePath = `dist/${packageName}/package.json`;
  return fs.existsSync(filePath)
    ? readManifest(filePath).version
    : "unavailable";
};

const assertDistMatchesSource = () => {
  const mismatches = packages.flatMap((packageName) => {
    const sourceVersion = readManifest(
      `packages/${packageName}/package.json`,
    ).version;
    const distVersion = readDistVersion(packageName);
    return distVersion === sourceVersion
      ? []
      : [`${packageName}: source ${sourceVersion}, dist ${distVersion}`];
  });

  if (mismatches.length > 0) {
    throw Error(
      `Build output is missing or stale. Run the build before publishing: ${mismatches.join(
        " | ",
      )}`,
    );
  }
};

const publishPackage = async (packageName: PackageName) => {
  await execWait(
    `npm publish --registry ${registry} --access public${
      publishTag ? ` --tag ${publishTag}` : ""
    }`,
    `dist/${packageName}`,
    verbose,
    true,
  );
};

const conciseReason = (reason: unknown) =>
  reason instanceof Error
    ? reason.message.replace(/\s*\r?\n\s*/g, " | ")
    : String(reason);

const reportResults = (
  operation: "publish",
  results: PromiseSettledResult<void>[],
  packageNames: readonly string[] = packages,
) => {
  const rows = results.map((result, index) => ({
    package: packageNames[index],
    status: result.status === "fulfilled" ? "SUCCESS" : "FAIL",
    message:
      result.status === "fulfilled"
        ? `${operation} succeeded`
        : conciseReason(result.reason),
  }));
  console.table(rows);
};

assertDistMatchesSource();
assertTypeDefinitions(packages);
const publishResults = await Promise.allSettled(
  packages.map((packageName) => publishPackage(packageName)),
);
reportResults("publish", publishResults);

const failures = publishResults.filter(({ status }) => status === "rejected");
if (failures.length > 0) {
  throw Error(`${failures.length} publish(es) failed`);
}
