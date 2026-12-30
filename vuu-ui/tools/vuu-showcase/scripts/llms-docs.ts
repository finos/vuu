import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import type { TreeSourceNode } from "@vuu-ui/vuu-utils";
import type { NodeData } from "./treeSourceFromFileSystem.ts";

/**
 * Plain markdown versions of the Showcase documents, for AI assistants and
 * other tools that read docs as text. See https://llmstxt.org.
 *
 * - every document as markdown, at its route with a .md extension, e.g
 *   /Docs/Table/GettingStarted.md
 * - /llms.txt, an index of the Docs documents with a summary of each
 * - /llms-full.txt, every Docs document in one file
 *
 * The MDX is reduced to markdown: imports and JSX are removed, the code shown
 * by each LivePreview is kept, a LivePreview with no code shows the source of
 * its example, admonitions become blockquotes and links to other documents
 * link to their markdown versions.
 */

type Node = TreeSourceNode<NodeData>;

export const LLMS_INDEX_URL = "/llms.txt";
export const LLMS_FULL_URL = "/llms-full.txt";

const DOCS_ROOT = "Docs";
const SUMMARY_LENGTH = 160;

const FENCE = /^\s*(```+|~~~+)/;
const MODULE_STATEMENT = /^\s*(import|export)\s/;
const STATEMENT_END = /(\bfrom\s+["'][^"']*["']|["'])\s*;?\s*$|;\s*$/;
const JSX_TAG = /^\s*<\/?[A-Z][\w.]*(\s|\/?>|$)/;
const JSX_TAG_END = />\s*$/;
const JSX_TAG_NAME = /^\s*<([A-Z][\w.]*)/;
const SELF_CLOSING_END = /\/>\s*$/;
const ADMONITION_OPEN = /^:::(\w+)(?:\[(.*)\])?\s*$/;
const ADMONITION_CLOSE = /^:::\s*$/;
const DOC_LINK = /\]\((\.{1,2}\/[^)\s#]*\.mdx)(#[^)\s]*)?\)/g;
const EXAMPLES_MODULE = /\.examples(\.tsx?)?$/;
const IMPORT_DECLARATION = /import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["']/g;

/** Imported names in a module, by local name */
const moduleImports = (source: string) => {
  const imports = new Map<string, { module: string; name: string }>();
  for (const [, specifiers, module] of source.matchAll(IMPORT_DECLARATION)) {
    for (const specifier of specifiers.split(",")) {
      const [name, local = name] = specifier.trim().split(/\s+as\s+/);
      if (name) imports.set(local.trim(), { module, name: name.trim() });
    }
  }
  return imports;
};

export interface MarkdownOptions {
  /**
   * The url of the markdown version of a linked document, given the link
   * target as written, relative to the document. Undefined leaves the link
   * as it is.
   */
  resolveLink?: (target: string) => string | undefined;
  /**
   * Source of an example rendered by a LivePreview that shows no code, given
   * the examples module (as imported) and the exported name.
   */
  exampleSource?: (module: string, name: string) => string | undefined;
}

/** Local name of each example imported from an examples module */
const exampleImports = (mdx: string) =>
  new Map(
    [...moduleImports(mdx)].filter(([, { module }]) =>
      EXAMPLES_MODULE.test(module),
    ),
  );

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

/** An MDX document as plain markdown */
export const mdxToMarkdown = (
  mdx: string,
  { resolveLink, exampleSource }: MarkdownOptions = {},
): string => {
  const text = mdx.replace(/^---\n[\s\S]*?\n---\n/, "");
  const examples = exampleImports(text);
  const out: string[] = [];
  let fence: string | undefined;
  let skipUntil: RegExp | undefined;
  // the name of a JSX element whose tag continues onto later lines
  let openTag: string | undefined;
  let quote = false;
  // the examples rendered by the current LivePreview, and whether it has code
  let preview: { examples: string[]; hasCode: boolean } | undefined;

  const emit = (line: string) => out.push(quote ? `> ${line}`.trimEnd() : line);

  const emitExampleSources = (names: string[]) => {
    for (const local of names) {
      const example = examples.get(local);
      const source = example && exampleSource?.(example.module, example.name);
      if (source) {
        emit("```tsx");
        source.replace(/\s+$/, "").split("\n").forEach(emit);
        emit("```");
      }
    }
  };

  for (const line of text.split("\n")) {
    if (fence) {
      emit(line);
      if (line.trim() === fence) {
        fence = undefined;
      }
      continue;
    }
    const fenceMatch = FENCE.exec(line);
    if (fenceMatch) {
      fence = fenceMatch[1];
      if (preview) preview.hasCode = true;
      emit(line);
    } else if (skipUntil) {
      if (skipUntil.test(line)) {
        if (openTag && preview && SELF_CLOSING_END.test(line)) {
          preview.examples.push(openTag);
        }
        skipUntil = openTag = undefined;
      }
    } else if (MODULE_STATEMENT.test(line)) {
      if (!STATEMENT_END.test(line)) skipUntil = STATEMENT_END;
    } else if (JSX_TAG.test(line)) {
      const trimmed = line.trim();
      if (/^<LivePreview\b/.test(trimmed)) {
        preview = { examples: [], hasCode: false };
        if (!JSX_TAG_END.test(line)) skipUntil = JSX_TAG_END;
      } else if (/^<\/LivePreview>/.test(trimmed)) {
        if (preview && !preview.hasCode) emitExampleSources(preview.examples);
        preview = undefined;
      } else if (!JSX_TAG_END.test(line)) {
        // a tag that continues onto later lines, e.g attributes one per line
        openTag = JSX_TAG_NAME.exec(line)?.[1];
        skipUntil = JSX_TAG_END;
      } else if (preview && SELF_CLOSING_END.test(line)) {
        preview.examples.push(JSX_TAG_NAME.exec(line)?.[1] as string);
      }
    } else if (ADMONITION_OPEN.test(line)) {
      const [, type, title] = ADMONITION_OPEN.exec(line) as RegExpExecArray;
      quote = true;
      emit(`**${title || capitalize(type)}**`);
      emit("");
    } else if (quote && ADMONITION_CLOSE.test(line)) {
      quote = false;
    } else {
      emit(
        line.replace(DOC_LINK, (link, target: string, anchor = "") => {
          const url = resolveLink?.(target);
          return url ? `](${url}${anchor})` : link;
        }),
      );
    }
  }

  return `${out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()}\n`;
};

/** Markdown inline syntax reduced to text, keeping code spans as written */
const summaryText = (markdown: string) =>
  markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/\*\*|`/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The first paragraph of prose in a document, shortened */
export const docSummary = (mdx: string) => {
  const paragraph: string[] = [];
  let inFence = false;
  for (const line of mdxToMarkdown(mdx).split("\n")) {
    if (FENCE.test(line)) {
      inFence = !inFence;
    }
    const prose =
      !inFence && /^[^\s#>|*`~-]/.test(line) && !/^\d+\./.test(line);
    if (prose) {
      paragraph.push(line);
    } else if (paragraph.length > 0) {
      break;
    }
  }
  const summary = summaryText(paragraph.join(" "));
  if (summary.length <= SUMMARY_LENGTH) {
    return summary;
  }
  const cut = summary.slice(0, SUMMARY_LENGTH);
  const sentenceEnd = cut.lastIndexOf(". ");
  return sentenceEnd > 60
    ? cut.slice(0, sentenceEnd + 1)
    : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};

export interface LlmsDoc {
  /** route of the document in the Showcase, without a leading slash */
  route: string;
  title: string;
  /** label of the folder containing the document, within Docs */
  section: string;
  summary: string;
  markdown: string;
}

const isDocument = (node: Node) => node.nodeData?.path?.endsWith(".mdx");

/** Every document in the tree, in tree order, with the folders above it */
const collectDocuments = (
  nodes: Node[],
  breadcrumb: string[] = [],
  documents: { node: Node; breadcrumb: string[] }[] = [],
) => {
  for (const node of nodes) {
    if (isDocument(node)) {
      documents.push({ node, breadcrumb });
    }
    if (Array.isArray(node.childNodes)) {
      collectDocuments(
        node.childNodes as Node[],
        [...breadcrumb, node.label],
        documents,
      );
    }
  }
  return documents;
};

/** Source line range of every example, by examples file and export name */
const collectExampleRanges = (
  nodes: Node[],
  showcaseDir: string,
  ranges = new Map<string, [number, number]>(),
) => {
  for (const { childNodes, nodeData } of nodes) {
    const { componentName, path: filePath, sourceRange } = nodeData ?? {};
    if (componentName && filePath && sourceRange) {
      ranges.set(
        `${path.resolve(showcaseDir, filePath)}#${componentName}`,
        sourceRange,
      );
    }
    if (Array.isArray(childNodes)) {
      collectExampleRanges(childNodes as Node[], showcaseDir, ranges);
    }
  }
  return ranges;
};

const examplesFile = (module: string, documentDir: string) =>
  [".tsx", ".ts"]
    .map((extension) => path.resolve(documentDir, `${module}${extension}`))
    .find((file) => fs.existsSync(file));

// an example that only renders another, e.g () => <ColumnFiltersExample />
const WRAPPER_EXAMPLE = /=>\s*\(?\s*<(\w+)\s*\/>\s*\)?\s*;?\s*$/;

/**
 * Source of an exported example. An example that only renders an example
 * imported from another examples module is followed to that example.
 */
const readExampleSource = (
  file: string | undefined,
  name: string,
  exampleRanges: Map<string, [number, number]>,
  depth = 0,
): string | undefined => {
  const range = file && exampleRanges.get(`${file}#${name}`);
  if (!file || !range) {
    return undefined;
  }
  const text = fs.readFileSync(file, "utf8");
  const source = text
    .split("\n")
    .slice(range[0] - 1, range[1])
    .join("\n");
  const rendered = WRAPPER_EXAMPLE.exec(source)?.[1];
  const imported = rendered && moduleImports(text).get(rendered);
  if (imported && depth < 3) {
    const importedFile = examplesFile(imported.module, path.dirname(file));
    return (
      readExampleSource(
        importedFile,
        imported.name,
        exampleRanges,
        depth + 1,
      ) ?? source
    );
  }
  return source;
};

/**
 * Markdown versions of every document in the tree. docLink gives the url a
 * link to another document is changed to, from the route and file of that
 * document. By default it is the root relative url of its markdown version.
 */
export const buildLlmsDocs = (
  treeSource: Node[],
  showcaseDir: string,
  docLink: (route: string, file: string) => string = (route) => `/${route}.md`,
): LlmsDoc[] => {
  const documents = collectDocuments(treeSource);
  const routesByFile = new Map(
    documents.map(({ node }) => [
      path.resolve(showcaseDir, node.nodeData?.path as string),
      node.id,
    ]),
  );
  const exampleRanges = collectExampleRanges(treeSource, showcaseDir);

  return documents.map(({ node, breadcrumb }) => {
    const filePath = path.resolve(showcaseDir, node.nodeData?.path as string);
    const documentDir = path.dirname(filePath);
    const mdx = fs.readFileSync(filePath, "utf8");
    const markdown = mdxToMarkdown(mdx, {
      resolveLink: (target) => {
        const file = path.resolve(documentDir, target);
        const route = routesByFile.get(file);
        return route === undefined ? undefined : docLink(route, file);
      },
      exampleSource: (module, name) =>
        readExampleSource(
          examplesFile(module, documentDir),
          name,
          exampleRanges,
        ),
    });
    return {
      route: node.id,
      title: node.label,
      section: breadcrumb.slice(1).join(" / "),
      summary: docSummary(mdx),
      markdown,
    };
  });
};

const docUrl = (doc: LlmsDoc, baseUrl: string) => `${baseUrl}/${doc.route}.md`;

const isDocsDocument = (doc: LlmsDoc) =>
  doc.route === DOCS_ROOT || doc.route.startsWith(`${DOCS_ROOT}/`);

/** Folder Index documents introduce their section, they are listed first */
const isSectionIndex = (doc: LlmsDoc, docs: LlmsDoc[]) =>
  docs.some(
    (other) => other !== doc && other.route.startsWith(`${doc.route}/`),
  );

const intro = (baseUrl: string) => `# Vuu UI

> React components and data sources for building trading and other data
> intensive applications on the Vuu server. Tables that scale to millions of
> rows of live data, filters, data editing, charts and layouts, built on the
> Salt design system.

Packages are published on npm as \`@vuu-ui/*\`. Start with
[What is Vuu](${baseUrl}/Docs/GettingStarted/WhatIsVuu.md) and the
[package map](${baseUrl}/Docs/GettingStarted/PackageMap.md).

Vuu components are built on Salt (\`@salt-ds/core\`). Use Salt components for
anything Vuu does not provide. For Salt itself, use the Salt MCP server
(\`npx @salt-ds/mcp@latest\`), these documents cover only Vuu and how it
combines with Salt. Use the Vuu \`Icon\` from \`@vuu-ui/vuu-ui-controls\` rather
than Salt icons.

Every document listed here is also available in one file,
[llms-full.txt](${baseUrl}${LLMS_FULL_URL}).
`;

/** The llms.txt index of the Docs documents, grouped by section */
export const llmsIndex = (docs: LlmsDoc[], baseUrl = "") => {
  const sections = new Map<string, LlmsDoc[]>();
  for (const doc of docs.filter(isDocsDocument)) {
    // a section index document belongs to its own section
    const section = isSectionIndex(doc, docs)
      ? [doc.section, doc.title].filter(Boolean).join(" / ")
      : doc.section;
    if (section) {
      const sectionDocs = sections.get(section) ?? [];
      sectionDocs.push(doc);
      sections.set(section, sectionDocs);
    }
  }
  const lines = [intro(baseUrl)];
  for (const [section, sectionDocs] of sections) {
    lines.push(`## ${section}`, "");
    for (const doc of sectionDocs) {
      const title = isSectionIndex(doc, docs) ? "Overview" : doc.title;
      const summary = doc.summary ? `: ${doc.summary}` : "";
      lines.push(`- [${title}](${docUrl(doc, baseUrl)})${summary}`);
    }
    lines.push("");
  }
  const examples = docs.filter((doc) => !isDocsDocument(doc));
  if (examples.length > 0) {
    lines.push(
      "## Optional",
      "",
      "Introductions to the example areas of the Showcase.",
      "",
    );
    for (const doc of examples) {
      const summary = doc.summary ? `: ${doc.summary}` : "";
      lines.push(`- [${doc.title}](${docUrl(doc, baseUrl)})${summary}`);
    }
    lines.push("");
  }
  return lines.join("\n");
};

/** Every Docs document, in one file */
export const llmsFull = (docs: LlmsDoc[], baseUrl = "") =>
  [
    intro(baseUrl),
    ...docs
      .filter(isDocsDocument)
      .map(
        (doc) => `---\n\nSource: ${docUrl(doc, baseUrl)}\n\n${doc.markdown}`,
      ),
  ].join("\n");

const write = (outDir: string, url: string, content: string) => {
  const target = path.join(outDir, url);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
};

/** Writes llms.txt, llms-full.txt and a markdown file per document */
export const writeLlmsDocs = (
  treeSource: Node[],
  showcaseDir: string,
  outDir: string,
  baseUrl = "",
) => {
  const docs = buildLlmsDocs(
    treeSource,
    showcaseDir,
    (route) => `${baseUrl}/${route}.md`,
  );
  for (const doc of docs) {
    write(outDir, `${doc.route}.md`, doc.markdown);
  }
  write(outDir, LLMS_INDEX_URL, llmsIndex(docs, baseUrl));
  write(outDir, LLMS_FULL_URL, llmsFull(docs, baseUrl));
  return docs.length;
};

/**
 * Run from the showcase folder to write the files without building the
 * Showcase, e.g
 *
 *   node ../tools/vuu-showcase/scripts/llms-docs.ts --out .showcase/llms
 */
if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      out: { type: "string", default: ".showcase/llms" },
      "base-url": { type: "string", default: process.env.SHOWCASE_URL ?? "" },
    },
  });
  const { treeSourceFromFileSystem } = await import(
    "./treeSourceFromFileSystem.ts"
  );
  const [treeSource] = treeSourceFromFileSystem("./src/examples");
  const outDir = path.resolve(values.out as string);
  const count = writeLlmsDocs(
    treeSource,
    process.cwd(),
    outDir,
    (values["base-url"] as string).replace(/\/$/, ""),
  );
  console.log(`wrote ${count} markdown documents and llms.txt to ${outDir}`);
}
