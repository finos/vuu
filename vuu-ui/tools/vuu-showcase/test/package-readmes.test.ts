import { describe, expect, it } from "vitest";
import {
  packageRows,
  readmeSection,
  updateReadme,
} from "../scripts/package-readmes";

const section = "<!-- vuu-docs:start -->\nNew\n<!-- vuu-docs:end -->";

describe("updateReadme", () => {
  it("writes a README for a package with none, or a stub", () => {
    expect(updateReadme(undefined, "@vuu-ui/a", section)).toBe(
      `# @vuu-ui/a\n\n${section}\n`,
    );
    expect(updateReadme("Stub\n", "@vuu-ui/a", section)).toBe(
      `# @vuu-ui/a\n\n${section}\n`,
    );
  });

  it("replaces the section between the markers, keeping the rest", () => {
    const readme = `# @vuu-ui/a\n\n<!-- vuu-docs:start -->\nOld\n<!-- vuu-docs:end -->\n\n## More\n`;
    expect(updateReadme(readme, "@vuu-ui/a", section)).toBe(
      `# @vuu-ui/a\n\n${section}\n\n## More\n`,
    );
  });

  it("adds the section after the package title", () => {
    const readme = "# @vuu-ui/a\n\nIntro one.\n\nIntro two.\n";
    expect(updateReadme(readme, "@vuu-ui/a", section)).toBe(
      `# @vuu-ui/a\n\n${section}\n\nIntro one.\n\nIntro two.\n`,
    );
  });

  it("puts the package title first when the README has another", () => {
    const readme = "# Life of a filter\n\nSome.\n\nNotes.\n";
    expect(updateReadme(readme, "@vuu-ui/a", section)).toBe(
      `# @vuu-ui/a\n\n${section}\n\n${readme}`,
    );
  });

  it("is unchanged when run again", () => {
    const once = updateReadme("# T\n\nA.\n\nB.\n", "@vuu-ui/a", section);
    expect(updateReadme(once, "@vuu-ui/a", section)).toBe(once);
  });
});

describe("packageRows", () => {
  it("reads table rows whose first cell is a package, with their section", () => {
    const rows = packageRows(
      "## Data\n\n| Package | What |\n| --- | --- |\n| `@vuu-ui/vuu-data-local` | Data sources |\n\n## Being retired\n\n| `@vuu-ui/old` | `New` from `@vuu-ui/new` |\n",
    );
    expect(rows.get("@vuu-ui/vuu-data-local")).toEqual({
      section: "Data",
      cells: ["Data sources"],
    });
    expect(rows.get("@vuu-ui/old")?.section).toBe("Being retired");
  });
});

describe("readmeSection", () => {
  it("marks a retired package and omits install", () => {
    const text = readmeSection(
      { name: "@vuu-ui/old", purpose: "`New`", retired: true },
      "guides",
      "ai",
    );
    expect(text).toContain("> **Being retired.**");
    expect(text).not.toContain("npm install");
  });

  it("leaves out documentation that is not covered by a guide", () => {
    const text = readmeSection(
      {
        name: "@vuu-ui/a",
        purpose: "Types",
        exports: "`A`",
        documentedIn: "Not covered by a guide",
        retired: false,
      },
      "guides",
      "ai",
    );
    expect(text).toContain("npm install @vuu-ui/a");
    expect(text).toContain("**Main exports:** `A`");
    expect(text).not.toContain("Documented in");
  });
});
