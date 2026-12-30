import { describe, expect, it } from "vitest";
import {
  docSummary,
  type LlmsDoc,
  llmsIndex,
  mdxToMarkdown,
} from "../scripts/llms-docs";

const mdx = `---
title: Columns
---
import { LivePreview } from "../components/LivePreview";
import {
  PinnedColumns,
  FitColumns as Fit,
} from "./02-Columns.examples";

# Columns

The **columns** of a [Table](./01-GettingStarted.mdx#sizing) are described by \`ColumnDescriptor\`.

<LivePreview defaultShowCode={false}>
  <PinnedColumns />

\`\`\`tsx
<Table config={config} />
\`\`\`

</LivePreview>

<LivePreview>
  <Fit
    height={300}
  />
</LivePreview>

:::warning[Deprecated]
Use \`pin\` instead.
:::

:::note
Plain note.
:::

See [elsewhere](https://example.com/a.mdx) and [Filters](../Filtering/Index.mdx).
`;

const markdown = mdxToMarkdown(mdx, {
  resolveLink: (target) =>
    target === "./01-GettingStarted.mdx"
      ? "/Docs/Table/GettingStarted.md"
      : undefined,
  exampleSource: (module, name) =>
    module === "./02-Columns.examples" && name === "FitColumns"
      ? "export const FitColumns = () => <Table />;"
      : undefined,
});

describe("mdxToMarkdown", () => {
  it("removes frontmatter, imports and JSX tags", () => {
    expect(markdown).not.toMatch(
      /title: Columns|import |<LivePreview|<\/LivePreview|<PinnedColumns|<Fit|height=/,
    );
    expect(markdown.startsWith("# Columns\n")).toBe(true);
  });

  it("keeps the code shown by a LivePreview, as written", () => {
    expect(markdown).toContain("```tsx\n<Table config={config} />\n```");
  });

  it("shows example source for a LivePreview without code", () => {
    expect(markdown).toContain(
      "```tsx\nexport const FitColumns = () => <Table />;\n```",
    );
  });

  it("converts admonitions to blockquotes", () => {
    expect(markdown).toContain("> **Deprecated**\n>\n> Use `pin` instead.");
    expect(markdown).toContain("> **Note**\n>\n> Plain note.");
    expect(markdown).not.toContain(":::");
  });

  it("links documents to their markdown versions, keeping anchors", () => {
    expect(markdown).toContain("[Table](/Docs/Table/GettingStarted.md#sizing)");
    // unresolved and external links are unchanged
    expect(markdown).toContain("[Filters](../Filtering/Index.mdx)");
    expect(markdown).toContain("[elsewhere](https://example.com/a.mdx)");
  });

  it("leaves code fences untouched", () => {
    const code =
      '```tsx\nimport { Table } from "@vuu-ui/vuu-table";\n<Table />\n:::note\n```\n';
    expect(mdxToMarkdown(code)).toBe(code);
  });
});

describe("docSummary", () => {
  it("is the first paragraph, keeping code spans", () => {
    expect(docSummary(mdx)).toBe(
      "The columns of a Table are described by ColumnDescriptor.",
    );
  });

  it("is shortened at a sentence end", () => {
    const long = `# T\n\n${"A sentence with words in it. ".repeat(10)}`;
    const summary = docSummary(long);
    expect(summary.length).toBeLessThanOrEqual(160);
    expect(summary.endsWith(".")).toBe(true);
  });
});

describe("llmsIndex", () => {
  const doc = (route: string, title: string, section: string): LlmsDoc => ({
    route,
    title,
    section,
    summary: `About ${title}`,
    markdown: "",
  });
  const docs = [
    doc("Docs/Table", "Table", ""),
    doc("Docs/Table/Columns", "Columns", "Table"),
    doc("Table", "Table examples", ""),
  ];

  it("lists Docs documents by section, the section index first", () => {
    const index = llmsIndex(docs, "https://vuu.example");
    expect(index).toContain(
      "## Table\n\n- [Overview](https://vuu.example/Docs/Table.md): About Table\n- [Columns](https://vuu.example/Docs/Table/Columns.md): About Columns",
    );
  });

  it("lists other documents as optional", () => {
    expect(llmsIndex(docs)).toContain(
      "## Optional\n\nIntroductions to the example areas of the Showcase.\n\n- [Table examples](/Table.md)",
    );
  });
});
