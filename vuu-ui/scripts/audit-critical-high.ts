/**
 * List the critical and high severity vulnerabilities that npm audit reports
 * for the installed packages:
 *   npm run audit:critical-high
 *
 * Columns: package, severity, direct (a dependency of a workspace package),
 * advisories (or the vulnerable dependency the package inherits them from),
 * fix (the change npm audit fix would make).
 */
import { spawnSync } from "node:child_process";

type Advisory = {
  title: string;
  severity: string;
  url: string;
};

type FixAvailable =
  | boolean
  | { name: string; version: string; isSemVerMajor: boolean };

type Vulnerability = {
  name: string;
  severity: string;
  isDirect: boolean;
  via: (string | Advisory)[];
  fixAvailable: FixAvailable;
};

type AuditReport = {
  vulnerabilities?: Record<string, Vulnerability>;
};

const SEVERITIES = ["critical", "high"];

// npm audit exits non-zero when it finds vulnerabilities, so read the report
// from stdout whatever the exit code.
const audit = spawnSync("npm", ["audit", "--json"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (!audit.stdout) {
  throw Error(`npm audit produced no report: ${audit.stderr}`);
}
const report = JSON.parse(audit.stdout) as AuditReport;

const describeVia = (via: Vulnerability["via"]) =>
  via
    .map((item) =>
      typeof item === "string"
        ? `via ${item}`
        : SEVERITIES.includes(item.severity)
          ? item.title
          : undefined,
    )
    .filter((item) => item !== undefined)
    .join(" | ");

const describeFix = (fix: FixAvailable) => {
  if (fix === true) return "npm audit fix";
  if (fix === false) return "none";
  return `${fix.name}@${fix.version}${fix.isSemVerMajor ? " (major)" : ""}`;
};

const rows = Object.values(report.vulnerabilities ?? {})
  .filter(({ severity }) => SEVERITIES.includes(severity))
  .sort(
    (a, b) =>
      SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity) ||
      a.name.localeCompare(b.name),
  )
  .map((vulnerability) => ({
    package: vulnerability.name,
    severity: vulnerability.severity,
    direct: vulnerability.isDirect ? "yes" : "",
    advisories: describeVia(vulnerability.via),
    fix: describeFix(vulnerability.fixAvailable),
  }));

if (rows.length === 0) {
  console.log("No critical or high severity vulnerabilities.");
} else {
  console.table(rows);
  const critical = rows.filter(({ severity }) => severity === "critical");
  console.log(
    `${critical.length} critical, ${rows.length - critical.length} high.`,
  );
}
