import { execWait } from "./utils.mjs";

function buildPackage(packageName) {
  console.log(`build TypeScript typedefs for ${packageName}`);
  execWait(
    "npm run --silent type-defs",
    `packages/${packageName}`,
  ).catch(() => {
    console.error(`Error processing ${packageName}`);
  });
}

const packages = [
  "core",
  "grid-layout",
  "vuu-context-menu",
  "vuu-codemirror",
  "vuu-chart",
  "core",
  "vuu-data-editing",
  "vuu-data-local",
  "vuu-data-react",
  "vuu-data-remote",
  "vuu-data-test",
  "vuu-datatable",
  "vuu-filter-parser",
  "vuu-filters",
  "vuu-icons",
  "vuu-layout",
  "vuu-notifications",
  "vuu-playwright-helpers",
  "vuu-shell",
  "vuu-table",
  "vuu-table-extras",
  "vuu-ui-controls",
  "vuu-utils",
  "workspace",
];

packages.forEach(buildPackage);
