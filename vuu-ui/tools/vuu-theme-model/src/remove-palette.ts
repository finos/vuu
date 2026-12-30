import postcss, { type Declaration, type Root, type Rule } from "postcss";
import { loadThemeSources, type ThemeSourceFile } from "./load-theme-sources.ts";

/**
 * Builds a theme with no palette from a Salt theme. Characteristics refer
 * directly to foundations:
 * - a palette token that differs by mode becomes light-dark(), so its two
 *   values sit together in the characteristic
 * - one that differs by accent refers to an accent ramp, a foundation that a
 *   brand can replace
 * - corner tokens, which Salt components use directly, are kept in a file of
 *   their own
 */

const PALETTE = /^--salt-palette-/;
/** The corner tokens that components use. */
const COMPONENT_CORNERS = new Set([
  "--salt-palette-corner-weaker",
  "--salt-palette-corner-weak",
  "--salt-palette-corner",
  "--salt-palette-corner-strongest",
]);
const PALETTE_REFERENCE = /var\(\s*(--salt-palette-[\w-]+)\s*\)/g;

const MODES = ["light", "dark"] as const;
type Mode = (typeof MODES)[number];
type Conditions = Record<string, string>;

const conditionsOf = (selector: string): Conditions =>
  Object.fromEntries(
    [...selector.matchAll(/\[data-([\w-]+)=["']?([^"'\]]+)["']?\]/g)].map(
      ([, name, value]) => [name, value],
    ),
  );

/** Classes and attributes, the only selectors a Salt theme uses. */
const specificityOf = (selector: string) =>
  (selector.match(/[.[]/g) ?? []).length;

interface PaletteValue {
  conditions: Conditions;
  specificity: number;
  value: string;
}

class Palette {
  #tokens = new Map<string, PaletteValue[]>();

  add({ prop, value }: Declaration, selector: string) {
    const values = this.#tokens.get(prop) ?? [];
    values.push({
      conditions: conditionsOf(selector),
      specificity: specificityOf(selector),
      value,
    });
    this.#tokens.set(prop, values);
  }

  get size() {
    return this.#tokens.size;
  }

  accents() {
    const accents = new Set<string>();
    for (const values of this.#tokens.values()) {
      for (const { conditions } of values) {
        if (conditions.accent) accents.add(conditions.accent);
      }
    }
    return [...accents];
  }

  /** The foundation value of a token, under the given conditions. */
  resolve(name: string, axes: Conditions): string {
    let best: PaletteValue | undefined;
    for (const value of this.#tokens.get(name) ?? []) {
      const applies = Object.entries(value.conditions).every(
        ([axis, axisValue]) => axes[axis] === axisValue,
      );
      if (applies && value.specificity >= (best?.specificity ?? 0)) {
        best = value;
      }
    }
    if (best === undefined) {
      throw Error(
        `[removePalette] ${name} has no value for ${JSON.stringify(axes)}`,
      );
    }
    return best.value.replace(PALETTE_REFERENCE, (_, token) =>
      this.resolve(token, axes),
    );
  }
}

export interface RemovePaletteOptions {
  /** A Salt theme, e.g. @salt-ds/theme/css/theme-next.css */
  entry: string;
  /** The class the theme's selectors are scoped to, e.g. "my-theme" */
  themeClass: string;
  /** The accent when a provider names none, or one the theme lacks. */
  defaultAccent?: string;
}

export interface PaletteFreeTheme {
  /** css by path. index.css imports the others. */
  files: Record<string, string>;
  /** How many palette tokens were removed. */
  removed: number;
}

/**
 * foundations/x.css and next/foundations/x.css are merged, next last.
 * Palette files hold a few foundations too, e.g. shadows.
 */
const targetPath = (sourcePath: string) => {
  const path = sourcePath.replace(/^next\//, "");
  return path.replace(/^palette\//, "foundations/");
};

export const removePalette = ({
  entry,
  themeClass,
  defaultAccent = "blue",
}: RemovePaletteOptions): PaletteFreeTheme => {
  const parsed = loadThemeSources(entry).map(
    ({ css, path }: ThemeSourceFile) => ({ path, root: postcss.parse(css) }),
  );

  const palette = new Palette();
  const corners: Rule[] = [];
  for (const { root } of parsed) {
    root.walkDecls(PALETTE, (decl) => {
      const rule = decl.parent as Rule;
      for (const selector of rule.selectors) palette.add(decl, selector);
      if (COMPONENT_CORNERS.has(decl.prop) && !corners.includes(rule)) {
        corners.push(rule);
      }
    });
  }
  const accents = palette.accents();
  const accentSteps = new Set<string>();

  /** Refers to the accent ramp, if the value is one that follows the accent. */
  const accentValue = (name: string, mode: Mode) => {
    const values = accents.map((accent) => ({
      accent,
      value: palette.resolve(name, { accent, mode }),
    }));
    if (values.every(({ value }) => value === values[0].value)) {
      return values[0].value;
    }
    const onRamp = values.map(({ accent, value }) =>
      value.replaceAll(`--salt-color-${accent}-`, "--salt-color-accent-"),
    );
    if (onRamp.some((value) => value !== onRamp[0])) {
      throw Error(
        `[removePalette] ${name} is not the same step of every accent: ${JSON.stringify(values)}`,
      );
    }
    for (const [, step] of onRamp[0].matchAll(
      /--salt-color-accent-([\w-]+)/g,
    )) {
      accentSteps.add(step);
    }
    return onRamp[0];
  };

  const foundationValue = (name: string, mode?: Mode) => {
    if (mode) return accentValue(name, mode);
    const [light, dark] = MODES.map((value) => accentValue(name, value));
    return light === dark ? light : `light-dark(${light}, ${dark})`;
  };

  /**
   * One class for the theme, so its rules apply only under a provider that
   * names it, plus the conditions of the original selector.
   */
  const scopeSelector = (selector: string) =>
    `.salt-theme.${themeClass}${selector.replace(/\.salt-theme(-next)?(?![\w-])/g, "")}`;

  const outputs = new Map<string, Root>();
  for (const { path, root } of parsed) {
    root.walkDecls((decl) => {
      if (PALETTE.test(decl.prop)) {
        decl.remove();
      } else if (decl.value.includes("--salt-palette-")) {
        const mode = conditionsOf((decl.parent as Rule).selector).mode as
          | Mode
          | undefined;
        decl.value = decl.value.replace(PALETTE_REFERENCE, (_, name) =>
          foundationValue(name, mode),
        );
      }
    });
    root.walkRules((rule) => {
      if (rule.parent?.type === "atrule") return; // a keyframe
      if (rule.nodes.every(({ type }) => type === "comment")) {
        rule.remove();
      } else {
        rule.selectors = [...new Set(rule.selectors.map(scopeSelector))];
      }
    });
    root.walkAtRules("import", (rule) => {
      rule.remove();
    });
    if (root.nodes.some(({ type }) => type !== "comment")) {
      const target = targetPath(path);
      const output = outputs.get(target);
      if (output) output.append(root.nodes);
      else outputs.set(target, root);
    }
  }

  const accentRule = (accent: string) => {
    const declarations = [...accentSteps]
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
      .map(
        (step) =>
          `  --salt-color-accent-${step}: var(--salt-color-${accent}-${step});`,
      );
    const condition =
      accent === defaultAccent ? "" : `[data-accent="${accent}"]`;
    return `.salt-theme.${themeClass}${condition} {\n${declarations.join("\n")}\n}`;
  };
  const accentCss = [
    "/* The accent ramp. Replace it to brand the theme. */",
    ...accents
      .toSorted(
        (a, b) => Number(b === defaultAccent) - Number(a === defaultAccent),
      )
      .map(accentRule),
  ].join("\n");

  const cornerCss = [
    "/* Salt components refer to these by name. */",
    ...["sharp", "rounded"].map((corner) => {
      const declarations = [...COMPONENT_CORNERS].map(
        (name) => `  ${name}: ${palette.resolve(name, { corner })};`,
      );
      const condition = corner === "sharp" ? "" : `[data-corner="${corner}"]`;
      return `.salt-theme.${themeClass}${condition} {\n${declarations.join("\n")}\n}`;
    }),
  ].join("\n");

  const files: Record<string, string> = {
    "foundations/accent.css": `${accentCss}\n`,
    "foundations/corner.css": `${cornerCss}\n`,
  };
  for (const [path, root] of outputs) {
    files[path] = `${root.toString().trim()}\n`;
  }

  const leftover = Object.entries(files).filter(
    ([path, css]) =>
      path !== "foundations/corner.css" && css.includes("--salt-palette-"),
  );
  if (leftover.length > 0) {
    throw Error(
      `[removePalette] palette tokens left in ${leftover.map(([path]) => path)}`,
    );
  }

  const layers = ["foundations", "characteristics", "deprecated"];
  const imports = Object.keys(files).sort(
    (a, b) =>
      layers.indexOf(a.split("/")[0]) - layers.indexOf(b.split("/")[0]) ||
      a.localeCompare(b),
  );
  files["index.css"] =
    `${imports.map((path) => `@import url(./${path});`).join("\n")}\n`;

  return {
    files,
    removed: palette.size - COMPONENT_CORNERS.size,
  };
};
