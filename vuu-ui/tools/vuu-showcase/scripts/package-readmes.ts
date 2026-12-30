import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { buildLlmsDocs } from "./llms-docs.ts";
import { treeSourceFromFileSystem } from "./treeSourceFromFileSystem.ts";

/**
 * Writes the introduction of each package README from two Docs pages: what
 * the package is for, from the Package map, and its main exports and where
 * they are documented, from the API index. The section sits between marker
 * comments, the rest of a README is left as it is. A package with no README,
 * or an empty one, gets a README with only this section.
 *
 * Run from the showcase folder, or with npm run showcase:readmes.
 * --check reports READMEs that are out of date, and changes nothing.
 */

const START = "<!-- vuu-docs:start -->";
const END = "<!-- vuu-docs:end -->";
const PACKAGE_MAP = "Docs/GettingStarted/PackageMap";
const API_INDEX = "Docs/Reference/ApiIndex";
const GITHUB_URL = "https://github.com/finos/vuu/blob/main/vuu-ui";
// published by the Publish UI docs workflow
const LLMS_URL = "https://finos.github.io/vuu/ui-docs/llms.txt";

type PackageRow = { section: string; cells: string[] };

/** Rows of the markdown tables in a document whose first cell is a package */
export const packageRows = (markdown: string) => {
  const rows = new Map<string, PackageRow>();
  let section = "";
  for (const line of markdown.split("\n")) {
    const heading = /^##\s+(.*)$/.exec(line);
    if (heading) {
      section = heading[1].trim();
    }
    const row = /^\|\s*`(@vuu-ui\/[^`]+)`\s*\|(.*)\|\s*$/.exec(line);
    if (row) {
      rows.set(row[1], {
        section,
        cells: row[2].split("|").map((cell) => cell.trim()),
      });
    }
  }
  return rows;
};

const NOT_DOCUMENTED = /^Not (covered|used)/;

export interface ReadmeSection {
  name: string;
  /** what the package is for, or for a package being retired its replacement */
  purpose?: string;
  exports?: string;
  documentedIn?: string;
  retired: boolean;
}

export const readmeSection = (
  { name, purpose, exports, documentedIn, retired }: ReadmeSection,
  guidesUrl: string,
  assistantsUrl: string,
) => {
  const lines = [
    START,
    "<!-- Written by npm run showcase:readmes, from the Package map and API index pages of the Vuu UI docs. Edit those pages, not this section. -->",
    "",
  ];
  if (retired) {
    lines.push(
      `> **Being retired.** Don't start new work with this package. Replacement: ${purpose}`,
      "",
    );
  } else if (purpose) {
    lines.push(purpose, "");
  }
  if (!retired) {
    lines.push("```bash", `npm install ${name}`, "```", "");
  }
  if (exports) {
    lines.push(
      `**${retired ? "Still needed for" : "Main exports"}:** ${exports}`,
      "",
    );
  }
  if (documentedIn && !NOT_DOCUMENTED.test(documentedIn)) {
    lines.push(`**Documented in:** ${documentedIn}`, "");
  }
  lines.push(
    `Vuu UI components are built on [Salt](https://www.saltdesignsystem.com/). The [Vuu UI guides](${guidesUrl}) cover every package. The guides are also published as markdown for AI assistants, indexed by [llms.txt](${LLMS_URL}), see [AI assistants](${assistantsUrl}).`,
    END,
  );
  return lines.join("\n");
};

/** A README with its docs section replaced, or added after its title */
export const updateReadme = (
  readme: string | undefined,
  name: string,
  section: string,
) => {
  const content = readme?.trim() ?? "";
  if (content.includes(START) && content.includes(END)) {
    const before = content.slice(0, content.indexOf(START));
    const after = content.slice(content.indexOf(END) + END.length);
    return `${before}${section}${after}\n`;
  }
  const lines = content.split("\n");
  // stub READMEs, a line or two, are replaced
  if (lines.filter((line) => line.trim()).length < 3) {
    return `# ${name}\n\n${section}\n`;
  }
  // a README titled with the package name keeps its title first
  if (lines[0].trim() !== `# ${name}`) {
    return `# ${name}\n\n${section}\n\n${content}\n`;
  }
  return `${[lines[0], "", section, "", ...lines.slice(1)]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")}\n`;
};

if (import.meta.main) {
  const { values } = parseArgs({
    options: { check: { type: "boolean", default: false } },
  });
  const showcaseDir = process.cwd();
  const vuuUiDir = path.resolve(showcaseDir, "..");
  const githubUrl = (file: string) =>
    `${GITHUB_URL}/${path.relative(vuuUiDir, file).split(path.sep).join("/")}`;

  const [treeSource] = treeSourceFromFileSystem("./src/examples");
  const docs = buildLlmsDocs(treeSource, showcaseDir, (_route, file) =>
    githubUrl(file),
  );
  const markdownOf = (route: string) => {
    const doc = docs.find((d) => d.route === route);
    if (!doc) throw Error(`No document at ${route}`);
    return doc.markdown;
  };
  const purposes = packageRows(markdownOf(PACKAGE_MAP));
  const apiIndex = packageRows(markdownOf(API_INDEX));
  const docsDir = path.join(showcaseDir, "src/examples/Docs");
  const guidesUrl = githubUrl(
    path.join(docsDir, "00-GettingStarted/Index.mdx"),
  );
  const assistantsUrl = githubUrl(
    path.join(docsDir, "00-GettingStarted/07-AIAssistants.mdx"),
  );

  const stale: string[] = [];
  for (const name of new Set([...purposes.keys(), ...apiIndex.keys()])) {
    const packageDir = path.join(vuuUiDir, "packages", name.split("/")[1]);
    // e.g @vuu-ui/core/workspace, a subpath, and the build tools
    if (name.split("/").length > 2 || !fs.existsSync(packageDir)) continue;
    const purpose = purposes.get(name);
    const api = apiIndex.get(name);
    const section = readmeSection(
      {
        name,
        purpose: purpose?.cells[0],
        exports: api?.cells[0],
        documentedIn: api?.cells[1],
        retired: purpose?.section === "Being retired",
      },
      guidesUrl,
      assistantsUrl,
    );
    const readmePath = path.join(packageDir, "README.md");
    const readme = fs.existsSync(readmePath)
      ? fs.readFileSync(readmePath, "utf8")
      : undefined;
    const updated = updateReadme(readme, name, section);
    if (updated !== readme) {
      stale.push(name);
      if (!values.check) fs.writeFileSync(readmePath, updated);
    }
  }
  if (values.check && stale.length > 0) {
    console.error(`READMEs out of date: ${stale.join(", ")}`);
    console.error("Run npm run showcase:readmes");
    process.exit(1);
  }
  console.log(
    `${values.check ? "out of date" : "updated"}: ${stale.join(", ") || "none"}`,
  );
}
