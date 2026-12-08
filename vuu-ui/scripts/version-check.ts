/**
 * Check package versions without building or publishing:
 *   npm run version-check
 *
 * Columns: package, src (package.json), dist (dist/package.json), npm alpha,
 * npm beta, npm latest. An asterisk marks an older or unavailable npm tag
 * in the dist version's release channel.
 */
import fs from "node:fs";
import { readJson } from "./package-json.ts";
import { packages, type PackageName } from "./publishable-packages.ts";

const registry = "https://registry.npmjs.org";

type PackageManifest = {
  name: string;
  version: string;
};
type NpmMetadata = {
  "dist-tags"?: Record<string, string>;
};
type VersionRow = {
  package: string;
  src: string;
  dist: string;
  "npm alpha": string;
  "npm beta": string;
  "npm latest": string;
};

const readManifest = (filePath: string) =>
  readJson(filePath) as PackageManifest;

const checkPackageVersion = async (
  packageName: PackageName,
): Promise<VersionRow> => {
  const { name, version } = readManifest(
    `packages/${packageName}/package.json`,
  );
  const distManifestPath = `dist/${packageName}/package.json`;
  const distVersion = fs.existsSync(distManifestPath)
    ? readManifest(distManifestPath).version
    : "-";
  const response = await fetch(`${registry}/${encodeURIComponent(name)}`);
  if (!response.ok && response.status !== 404) {
    throw Error(`npm registry returned ${response.status} for ${name}`);
  }

  const metadata: NpmMetadata =
    response.status === 404 ? {} : await response.json();
  return {
    package: name,
    src: version,
    dist: distVersion,
    "npm alpha": metadata["dist-tags"]?.alpha ?? "-",
    "npm beta": metadata["dist-tags"]?.beta ?? "-",
    "npm latest": metadata["dist-tags"]?.latest ?? "-",
  };
};

type ParsedVersion = { release: number[]; prerelease: string[] };

const parseVersion = (version: string): ParsedVersion | undefined => {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(
    version,
  );
  if (!match) return undefined;
  return {
    release: match.slice(1, 4).map(Number),
    prerelease: match[4]?.split(".") ?? [],
  };
};

const compareIdentifiers = (a: string, b: string) => {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) return Number(a) - Number(b);
  if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
};

// Semver precedence: negative when a is older than b.
const compareVersions = (a: ParsedVersion, b: ParsedVersion) => {
  for (let i = 0; i < 3; i++) {
    if (a.release[i] !== b.release[i]) return a.release[i] - b.release[i];
  }
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return b.prerelease.length - a.prerelease.length;
  }
  const length = Math.min(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const result = compareIdentifiers(a.prerelease[i], b.prerelease[i]);
    if (result !== 0) return result;
  }
  return a.prerelease.length - b.prerelease.length;
};

// The npm tag column that a dist version would be published to.
const releaseChannelColumn = ({
  prerelease: [channel = "latest"],
}: ParsedVersion) =>
  channel === "alpha" || channel === "beta" || channel === "latest"
    ? (`npm ${channel}` as const)
    : undefined;

const isOlderThan = (npmVersion: string, distVersion: ParsedVersion) => {
  const parsed = parseVersion(npmVersion);
  return !parsed || compareVersions(parsed, distVersion) < 0;
};

const results = await Promise.allSettled(packages.map(checkPackageVersion));
const failures = results.filter(({ status }) => status === "rejected");
let hasUnpublishedVersions = false;

console.table(
  results.map((result, index) => {
    if (result.status === "rejected") {
      return {
        package: packages[index],
        error:
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason),
      };
    }
    const row = result.value;
    const distVersion = parseVersion(row.dist);
    if (distVersion) {
      const column = releaseChannelColumn(distVersion);
      if (column && isOlderThan(row[column], distVersion)) {
        row[column] += " *";
        hasUnpublishedVersions = true;
      }
    }
    return row;
  }),
  [
    "package",
    "src",
    "dist",
    "npm alpha",
    "npm beta",
    "npm latest",
    ...(failures.length ? ["error"] : []),
  ],
);

if (hasUnpublishedVersions) {
  console.log(
    "* npm tag is older than dist or unavailable in the dist release channel.",
  );
}
if (failures.length) {
  throw Error(`${failures.length} version check(s) failed`);
}
