/**
 * Fails if any package that our published packages depend on at runtime has a
 * licence that is not allowed.
 *
 *   node ./scripts/check-licenses.ts
 *
 * Reads package-lock.json, so it needs no install. It starts from the
 * dependencies, optionalDependencies and peerDependencies of each package in
 * publishable-packages.ts and follows them through the lockfile, the way Node
 * resolves them, so transitive packages are checked too. devDependencies, and
 * dependencies of workspaces that are not published (showcase, sample apps,
 * tools), are not. Workspace packages themselves are not checked.
 *
 * The allow-list (scripts/license-allowlist.json) has:
 *   licenses  SPDX ids that are allowed everywhere. An expression passes if
 *             any OR alternative has all of its AND terms allowed.
 *   packages  per-package exceptions, each with the licence the lockfile
 *             records for it (UNKNOWN when it records none) and the reason.
 * An exception that no checked package needs is reported as stale and must
 * be removed, so the list only shrinks.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { packages as publishedPackages } from "./publishable-packages.ts";

type LockPackage = {
  name?: string;
  version?: string;
  license?: string;
  link?: boolean;
  resolved?: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
};

type Allowlist = {
  licenses: string[];
  packages: Record<string, { license: string; reason: string }>;
};

const root = path.resolve(import.meta.dirname, "..");
const lock = JSON.parse(
  readFileSync(path.join(root, "package-lock.json"), "utf8"),
) as { packages: Record<string, LockPackage> };
const lockPackages = lock.packages;
const allowlist = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "license-allowlist.json"), "utf8"),
) as Allowlist;

const allowed = new Set(allowlist.licenses);

const isAllowed = (expression: string) =>
  expression
    .replace(/[()]/g, " ")
    .split(/\s+OR\s+/)
    .some((alternative) =>
      alternative
        .split(/\s+AND\s+/)
        .every((term) => allowed.has(term.trim())),
    );

/**
 * The lockfile location `name` resolves to when required from `from`: the
 * nearest node_modules/<name> in `from` or any directory above it.
 */
const resolve = (from: string, name: string) => {
  let dir = from;
  for (;;) {
    const location = dir ? `${dir}/node_modules/${name}` : `node_modules/${name}`;
    if (lockPackages[location]) return location;
    if (!dir) return undefined;
    const parent = dir.lastIndexOf("/node_modules/");
    dir = parent === -1 ? "" : dir.slice(0, parent);
  }
};

const failures: string[] = [];
const exceptionsUsed = new Set<string>();
const visited = new Set<string>();
const pending = publishedPackages.map((name) => `packages/${name}`);

for (const workspace of pending) {
  if (!lockPackages[workspace]) {
    failures.push(`${workspace} is in publishable-packages.ts but not in the lockfile`);
  }
}

let checked = 0;

while (pending.length > 0) {
  let location = pending.pop() as string;
  let pkg = lockPackages[location];
  if (pkg?.link && pkg.resolved) {
    location = pkg.resolved;
    pkg = lockPackages[location];
  }
  if (!pkg || visited.has(location)) continue;
  visited.add(location);

  if (location.includes("node_modules/")) {
    checked += 1;
    const name = location.slice(location.lastIndexOf("node_modules/") + 13);
    const license = pkg.license ?? "UNKNOWN";
    if (!isAllowed(license)) {
      const exception = allowlist.packages[name];
      if (exception?.license === license) {
        exceptionsUsed.add(name);
      } else {
        failures.push(`${name}@${pkg.version}  ${license}  (${location})`);
      }
    }
  }

  const optional = new Set([
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...Object.entries(pkg.peerDependenciesMeta ?? {})
      .filter(([, meta]) => meta.optional)
      .map(([name]) => name),
  ]);
  const names = new Set([
    ...Object.keys(pkg.dependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ]);
  for (const name of names) {
    const target = resolve(location, name);
    if (target) {
      pending.push(target);
    } else if (!optional.has(name)) {
      failures.push(`${name}, required by ${location}, is not in the lockfile`);
    }
  }
}

const stale = Object.keys(allowlist.packages).filter(
  (name) => !exceptionsUsed.has(name),
);

if (failures.length > 0) {
  console.error(`Licences not allowed (${failures.length}):`);
  for (const failure of failures) console.error(`  ${failure}`);
}
if (stale.length > 0) {
  console.error(
    `Stale exceptions in license-allowlist.json, remove them: ${stale.join(", ")}`,
  );
}
if (failures.length > 0 || stale.length > 0) {
  process.exit(1);
}
console.log(`Licences OK: ${checked} packages checked, the runtime dependencies of ${publishedPackages.length} published packages.`);
