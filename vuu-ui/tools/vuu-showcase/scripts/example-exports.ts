import fs from "fs";
import path from "path";
import {
  type ExportDeclaration,
  getTextOfJSDocComment,
  type Identifier,
  type ImportDeclaration,
  type JSDoc,
  type NamedImports,
  type NamespaceImport,
  type Node,
  type PropertyAccessExpression,
  type SourceFile,
  type StringLiteral,
  SyntaxKind,
  type VariableStatement,
} from "typescript/ast";
import { API } from "typescript/sync";

export type ExampleExport = {
  componentName: string;
  description?: string;
  /**
   * Relative module specifiers (./ or ../) of the imports the example uses,
   * directly or through declarations local to the examples file, in import
   * order. Side effect imports, e.g of css, are used by every example.
   */
  localImports: string[];
  /** 1-based, inclusive line range of the export, including its doc comment */
  sourceRange: [number, number];
  tags?: string[];
  title?: string;
};

// legacy tags syntax: /** tags=data-consumer */
const LEGACY_TAGS = /^\s*tags=([-a-z,]*)\s*$/;

const isExported = (statement: Node) =>
  statement.modifiers?.some((m) => m.kind === SyntaxKind.ExportKeyword) ===
  true;

const isJSDoc = (node: Node): node is JSDoc => node.kind === SyntaxKind.JSDoc;

const splitTags = (text: string) =>
  text
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");

const readDocComment = (statement: Node) => {
  const docs = statement.jsDoc?.filter(isJSDoc) ?? [];
  let description: string | undefined;
  let tags: string[] | undefined;
  let title: string | undefined;

  for (const doc of docs) {
    const text = getTextOfJSDocComment(doc.comment)?.trim();
    const legacyTags = text?.match(LEGACY_TAGS);
    if (legacyTags) {
      tags = splitTags(legacyTags[1]);
    } else if (text) {
      description = text.replace(/\s*\n\s*/g, " ");
    }
    for (const tag of doc.tags ?? []) {
      const value = getTextOfJSDocComment(tag.comment)?.trim();
      if (tag.tagName.text === "tags" && value) {
        tags = splitTags(value);
      } else if (tag.tagName.text === "title" && value) {
        title = value;
      }
    }
  }
  return { description, tags, title };
};

let sharedApi: API | undefined;

/**
 * Runs fn with one parser for every file it parses. Starting the parser costs
 * far more than parsing a file.
 */
export const withParser = <T>(fn: () => T): T => {
  if (sharedApi) {
    return fn();
  }
  sharedApi = new API();
  try {
    return fn();
  } finally {
    sharedApi.close();
    sharedApi = undefined;
  }
};

/**
 * TypeScript 7 has no in-process parser, the sync API parses via the native
 * compiler.
 */
const parseSourceFile = (fileName: string, sourceText: string): SourceFile =>
  withParser(
    () => (sharedApi as API).createSourceFile(fileName, sourceText).sourceFile,
  );

/**
 * Finds the examples exported from an examples module. Every exported const
 * whose name begins with an upper case letter is an example. A JSDoc comment
 * on the export supplies optional metadata:
 *
 *   /**
 *    * Description of the example
 *    * @tags data-consumer
 *    * @title Explicit title, overrides the humanised name
 *    *\/
 *
 * The legacy form `/** tags=data-consumer *\/` is still supported.
 */
export const parseExampleExports = (
  fileName: string,
  sourceText: string,
): ExampleExport[] => {
  const sourceFile = parseSourceFile(fileName, sourceText);
  const lineOf = (pos: number) =>
    sourceFile.getLineAndCharacterOfPosition(pos).line + 1;

  const imports = fileImports(sourceFile);
  const examples: ExampleExport[] = [];
  for (const statement of sourceFile.statements) {
    if (
      statement.kind === SyntaxKind.VariableStatement &&
      isExported(statement)
    ) {
      const { description, tags, title } = readDocComment(statement);
      const docStart = statement.jsDoc?.[0]?.getStart(sourceFile);
      const start = lineOf(docStart ?? statement.getStart(sourceFile));
      const end = lineOf(statement.getEnd());
      const { declarationList } = statement as VariableStatement;
      for (const declaration of declarationList.declarations) {
        if (
          declaration.name.kind === SyntaxKind.Identifier &&
          /^[A-Z]/.test(declaration.name.text)
        ) {
          const example: ExampleExport = {
            componentName: declaration.name.text,
            localImports: imports.usedBy(statement),
            sourceRange: [start, end],
          };
          if (description) example.description = description;
          if (tags) example.tags = tags;
          if (title) example.title = title;
          examples.push(example);
        }
      }
    }
  }
  return examples;
};

const isRelative = (specifier: string) => /^\.\.?\//.test(specifier);

const moduleSpecifierOf = (statement: Node) => {
  const { moduleSpecifier } = statement as
    | ImportDeclaration
    | ExportDeclaration;
  return moduleSpecifier?.kind === SyntaxKind.StringLiteral
    ? (moduleSpecifier as StringLiteral).text
    : undefined;
};

/** Names referenced within a node, excluding property names (a.b) */
const identifiersOf = (node: Node, names = new Set<string>()) => {
  const visit = (child: Node): undefined => {
    if (child.kind === SyntaxKind.Identifier) {
      names.add((child as Identifier).text);
    } else if (child.kind === SyntaxKind.PropertyAccessExpression) {
      visit((child as PropertyAccessExpression).expression);
    } else {
      child.forEachChild(visit);
    }
  };
  visit(node);
  return names;
};

/** Names declared by a top level statement */
const declaredNames = (statement: Node): string[] => {
  if (statement.kind === SyntaxKind.VariableStatement) {
    return (statement as VariableStatement).declarationList.declarations
      .map(({ name }) => name)
      .filter((name) => name.kind === SyntaxKind.Identifier)
      .map((name) => (name as Identifier).text);
  }
  const { name } = statement as { name?: Node };
  return name?.kind === SyntaxKind.Identifier
    ? [(name as Identifier).text]
    : [];
};

const importedNames = ({ importClause }: ImportDeclaration): string[] => {
  if (!importClause) {
    return [];
  }
  const names = importClause.name ? [importClause.name.text] : [];
  const bindings = importClause.namedBindings;
  if (bindings?.kind === SyntaxKind.NamespaceImport) {
    names.push((bindings as NamespaceImport).name.text);
  } else if (bindings?.kind === SyntaxKind.NamedImports) {
    for (const { name } of (bindings as NamedImports).elements) {
      names.push(name.text);
    }
  }
  return names;
};

/**
 * The relative imports of a module and, for any top level statement, the
 * relative imports it uses.
 */
const fileImports = (sourceFile: SourceFile) => {
  /** imported name => module specifier */
  const importedFrom = new Map<string, string>();
  const sideEffectImports: string[] = [];
  /** in import order */
  const specifiers: string[] = [];
  /** local declaration name => names it references */
  const localReferences = new Map<string, Set<string>>();

  for (const statement of sourceFile.statements) {
    if (statement.kind === SyntaxKind.ImportDeclaration) {
      const specifier = moduleSpecifierOf(statement);
      if (specifier && isRelative(specifier)) {
        if (!specifiers.includes(specifier)) {
          specifiers.push(specifier);
        }
        const declaration = statement as ImportDeclaration;
        if (declaration.importClause) {
          for (const name of importedNames(declaration)) {
            importedFrom.set(name, specifier);
          }
        } else {
          sideEffectImports.push(specifier);
        }
      }
    } else {
      const names = declaredNames(statement);
      if (names.length > 0) {
        const references = identifiersOf(statement);
        for (const name of names) {
          localReferences.set(name, references);
        }
      }
    }
  }

  const usedBy = (statement: Node) => {
    const used = new Set<string>(sideEffectImports);
    const visited = new Set<string>(declaredNames(statement));
    const pending = [...identifiersOf(statement)];
    while (pending.length > 0) {
      const name = pending.pop() as string;
      const specifier = importedFrom.get(name);
      if (specifier) {
        used.add(specifier);
      } else if (!visited.has(name)) {
        visited.add(name);
        pending.push(...(localReferences.get(name) ?? []));
      }
    }
    return specifiers.filter((specifier) => used.has(specifier));
  };

  return { usedBy };
};

/**
 * Relative module specifiers a module imports or re-exports from, in source
 * order.
 */
export const parseLocalImports = (
  fileName: string,
  sourceText: string,
): string[] => {
  const sourceFile = parseSourceFile(fileName, sourceText);
  const specifiers: string[] = [];
  for (const statement of sourceFile.statements) {
    if (
      statement.kind === SyntaxKind.ImportDeclaration ||
      statement.kind === SyntaxKind.ExportDeclaration
    ) {
      const specifier = moduleSpecifierOf(statement);
      if (
        specifier &&
        isRelative(specifier) &&
        !specifiers.includes(specifier)
      ) {
        specifiers.push(specifier);
      }
    }
  }
  return specifiers;
};

const SOURCE_EXTENSIONS = [".tsx", ".ts", ".css"];
const isSourceFile = (filePath: string) =>
  SOURCE_EXTENSIONS.includes(path.extname(filePath));

const isFile = (filePath: string) =>
  fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() === true;

/** The file a relative import resolves to, undefined if not a source file */
const resolveImport = (fromFile: string, specifier: string) => {
  const target = path.posix.join(path.posix.dirname(fromFile), specifier);
  const candidates = isSourceFile(target)
    ? [target]
    : [".tsx", ".ts", "/index.tsx", "/index.ts"].map((ext) => target + ext);
  return candidates.find(isFile);
};

/** Paths keep the form of the examples file path, e.g ./src/examples/… */
const withPrefix = (examplesFile: string, filePath: string) =>
  examplesFile.startsWith("./") ? `./${filePath}` : filePath;

/**
 * The local files an example uses: the files its imports resolve to and,
 * transitively, the files those import, breadth first. Package imports are
 * not followed, nor are imports of files outside rootDir. Paths are posix,
 * relative to the current directory, as is examplesFile.
 */
export const findSourceFiles = (
  examplesFile: string,
  localImports: string[],
  rootDir: string,
  readImports: (filePath: string) => string[] = cachedLocalImports,
): string[] => {
  const root = path.posix.normalize(rootDir).replace(/\/$/, "");
  const self = path.posix.normalize(examplesFile);
  const within = (filePath: string) => filePath.startsWith(`${root}/`);
  const found: string[] = [];
  const pending: Array<[string, string[]]> = [[self, localImports]];
  while (pending.length > 0) {
    const [fromFile, specifiers] = pending.shift() as [string, string[]];
    for (const specifier of specifiers) {
      const filePath = resolveImport(fromFile, specifier);
      if (
        filePath &&
        filePath !== self &&
        within(filePath) &&
        !found.includes(filePath)
      ) {
        found.push(filePath);
        if (path.extname(filePath) !== ".css") {
          pending.push([filePath, readImports(filePath)]);
        }
      }
    }
  }
  return found.map((filePath) => withPrefix(examplesFile, filePath));
};

const importsCache = new Map<string, string[]>();

const cachedLocalImports = (filePath: string) => {
  let imports = importsCache.get(filePath);
  if (imports === undefined) {
    imports = parseLocalImports(filePath, fs.readFileSync(filePath, "utf8"));
    importsCache.set(filePath, imports);
  }
  return imports;
};
