import { execWait } from "./utils.ts";

export const buildAll = async () => {
  const buildPackage = async (packageName: string) =>
    execWait(`npm run --silent build`, `packages/${packageName}`).catch(
      (err) => {
        console.error(`[${packageName}] ${err.toString()}`);
        process.exit(1);
      },
    );

  const wave1 = [
    "core",
    "vuu-data-types",
    "vuu-table-types",
    "vuu-filter-types",
    "vuu-protocol-types",
    "vuu-playwright-helpers",
    "vuu-data-test",
    "vuu-filter-parser",
    "vuu-icons",
    "vuu-utils",
    "vuu-codemirror",
    "vuu-theme",
  ];
  const wave2 = [
    "grid-layout",
    "vuu-data-editing",
    "vuu-data-remote",
    "vuu-data-local",
    "vuu-notifications",
    "vuu-ui-controls",
  ];
  const wave3 = ["vuu-data-editing", "vuu-filters", "workspace"];
  const wave4 = [
    "core",
    "vuu-chart",
    "vuu-context-menu",
    "vuu-datatable",
    "vuu-table",
    "vuu-data-react",
    "vuu-table-extras",
    "vuu-layout",
    "vuu-shell",
  ];

  await Promise.all(wave1.map(buildPackage));
  await Promise.all(wave2.map(buildPackage));
  await Promise.all(wave3.map(buildPackage));
  await Promise.all(wave4.map(buildPackage));
};

buildAll();
