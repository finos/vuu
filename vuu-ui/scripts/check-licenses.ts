/**
 * Fails if any package installed for production has a licence that is not
 * allowed.
 *
 *   node ./scripts/check-licenses.ts
 *
 * Reads package-lock.json, so it needs no install. Every package under
 * node_modules that is not dev-only is checked, including those pulled in
 * transitively; workspace packages are skipped.
 *
 * The allow-list (scripts/license-allowlist.json) has:
 *   licenses  SPDX ids that are allowed everywhere. An expression passes if
 *             any OR alternative has all of its AND terms allowed.
 *   packages  per-package exceptions, each with the licence the lockfile
 *             records for it (UNKNOWN when it records none) and the reason.
 * An exception that no installed package needs is reported as stale and must
 * be removed, so the list only shrinks.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

type LockPackage = {
  version?: string;
  license?: string;
  dev?: boolean;
  link?: boolean;
};

type Allowlist = {
  licenses: string[];
  packages: Record<string, { license: string; reason: string }>;
};

const root = path.resolve(import.meta.dirname, "..");
const lock = JSON.parse(
  readFileSync(path.join(root, "package-lock.json"), "utf8"),
) as { packages: Record<string, LockPackage> };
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

const failures: string[] = [];
const exceptionsUsed = new Set<string>();
let checked = 0;

for (const [location, pkg] of Object.entries(lock.packages)) {
  if (!location.includes("node_modules/") || pkg.dev || pkg.link) {
    continue;
  }
  checked += 1;
  const name = location.slice(location.lastIndexOf("node_modules/") + 13);
  const license = pkg.license ?? "UNKNOWN";
  if (isAllowed(license)) {
    continue;
  }
  const exception = allowlist.packages[name];
  if (exception?.license === license) {
    exceptionsUsed.add(name);
  } else {
    failures.push(`${name}@${pkg.version}  ${license}  (${location})`);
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
console.log(`Licences OK: ${checked} production packages checked.`);
