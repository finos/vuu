/**
 * Publish all packages, optionally using a prerelease npm dist-tag:
 *   npm run pub -- --tag alpha
 *   npm run pub -- --tag beta
 *
 * Check versions separately:
 *   npm run version-check
 *
 * Add --package <name> to publish a single package.
 * Add --otp <code> when your npm account requires two-factor authentication
 * to publish. The code from your authenticator app is passed to every
 * npm publish, so run the command straight after reading it.
 * Add --verbose to print complete command output when a command fails.
 * Add --help to print out the available command flags.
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

type FlagSpec = {
  name: string;
  expectsValue?: boolean;
  description: string;
};

const FLAGS: FlagSpec[] = [
  {
    name: "--tag",
    expectsValue: true,
    description: "Publish using a prerelease npm dist-tag (alpha or beta).",
  },
  {
    name: "--package",
    expectsValue: true,
    description: `Publish a single package instead of all packages. One of: ${packages.join(", ")}.`,
  },
  {
    name: "--otp",
    expectsValue: true,
    description:
      "One-time password from your authenticator app, for accounts that require 2FA to publish.",
  },
  {
    name: "--verbose",
    description: "Print complete command output when a command fails.",
  },
  {
    name: "--help",
    description: "Print this help message.",
  },
];

const printHelp = () => {
  console.log("Usage: npm run pub -- [options]\n\nOptions:");
  for (const flag of FLAGS) {
    const usage = flag.expectsValue ? `${flag.name} <value>` : flag.name;
    console.log(`  ${usage.padEnd(20)} ${flag.description}`);
  }
};

const assertKnownArguments = () => {
  const args = process.argv.slice(2);
  const valueFlagNames = FLAGS.filter((flag) => flag.expectsValue).map(
    (flag) => flag.name,
  );
  const knownFlagNames = FLAGS.map((flag) => flag.name);

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (valueFlagNames.includes(arg)) {
      i++; // consume the value that follows
      continue;
    }
    const isKnownFlag =
      knownFlagNames.includes(arg) ||
      valueFlagNames.some((name) => arg.startsWith(`${name}=`));
    if (!isKnownFlag) {
      console.error(`Unknown argument: "${arg}"\n`);
      printHelp();
      process.exit(1);
    }
  }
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

if (getArgument("--help") !== undefined) {
  printHelp();
  process.exit(0);
}

assertKnownArguments();

const verbose = getArgument("--verbose") !== undefined;
const publishTag = getArgument("--tag", true);
const packageArgument = getArgument("--package", true);
const otp = getArgument("--otp", true);

if (publishTag && !["alpha", "beta"].includes(publishTag)) {
  throw Error(`Unsupported publish tag "${publishTag}". Use alpha or beta.`);
}

// The code is added to a shell command, so accept only letters, digits and
// dashes (authenticator codes and npm recovery codes).
if (otp !== undefined && !/^[A-Za-z0-9-]+$/.test(otp)) {
  throw Error(
    "--otp needs the code from your authenticator app, e.g. --otp 123456.",
  );
}

if (packageArgument && !packages.includes(packageArgument as PackageName)) {
  throw Error(
    `Unsupported package "${packageArgument}". Use one of: ${packages.join(", ")}.`,
  );
}

const targetPackages: readonly PackageName[] = packageArgument
  ? [packageArgument as PackageName]
  : packages;

const readManifest = (filePath: string) =>
  readJson(filePath) as PackageManifest;

const readDistVersion = (packageName: PackageName) => {
  const filePath = `dist/${packageName}/package.json`;
  return fs.existsSync(filePath)
    ? readManifest(filePath).version
    : "unavailable";
};

const assertDistMatchesSource = (packageNames: readonly PackageName[]) => {
  const mismatches = packageNames.flatMap((packageName) => {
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
    }${otp ? ` --otp ${otp}` : ""}`,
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
  packageNames: readonly string[],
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

assertDistMatchesSource(targetPackages);
assertTypeDefinitions(targetPackages);
const publishResults = await Promise.allSettled(
  targetPackages.map((packageName) => publishPackage(packageName)),
);
reportResults("publish", publishResults, targetPackages);

const failures = publishResults.filter(({ status }) => status === "rejected");
if (failures.length > 0) {
  throw Error(`${failures.length} publish(es) failed`);
}
