import path from "node:path";
import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";
import { removePalette } from "../src/remove-palette.ts";
import { loadThemeSources } from "../src/load-theme-sources.ts";

const entry = path.resolve(
  import.meta.dirname,
  "../../../node_modules/@salt-ds/theme/css/theme-next.css",
);

type Axes = Record<string, string>;

/** The value of every token under the given axes, down to literal values. */
const resolveAll = (css: string, axes: Axes) => {
  const declared = new Map<string, { specificity: number; value: string }>();
  postcss.parse(css).walkDecls(/^--/, ({ parent, prop, value }) => {
    for (const selector of (parent as Rule).selectors) {
      const conditions = [
        ...selector.matchAll(/\[data-([\w-]+)=["']?([^"'\]]+)["']?\]/g),
      ];
      const density = selector.match(/\.salt-density-(\w+)/)?.[1];
      const applies =
        conditions.every(([, axis, v]) => axes[axis] === v) &&
        (density === undefined || density === axes.density);
      const specificity = (selector.match(/[.[]/g) ?? []).length;
      if (applies && specificity >= (declared.get(prop)?.specificity ?? 0)) {
        declared.set(prop, { specificity, value });
      }
    }
  });
  const resolve = (value: string): string =>
    value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (reference, name) => {
      const token = declared.get(name);
      return token ? resolve(token.value) : reference;
    });
  // the colours inside light-dark() are rgb(), rgba() or names
  const colour = String.raw`((?:rgba?\([^()]*\))|[\w#-]+)`;
  const lightDark = new RegExp(
    String.raw`light-dark\(\s*${colour}\s*,\s*${colour}\s*\)`,
    "g",
  );
  return new Map(
    [...declared].map(([name, { value }]) => [
      name,
      resolve(value)
        .replace(lightDark, axes.mode === "light" ? "$1" : "$2")
        .replace(/\s+/g, " "),
    ]),
  );
};

const theme = removePalette({ entry, themeClass: "my-theme" });
const saltCss = loadThemeSources(entry)
  .map(({ css }) => css)
  .join("\n");
const themeCss = Object.entries(theme.files)
  .filter(([file]) => file !== "index.css")
  .map(([, css]) => css)
  .join("\n");

const axes = ["light", "dark"].flatMap((mode) =>
  ["blue", "teal"].flatMap((accent) =>
    ["sharp", "rounded"].flatMap((corner) =>
      ["touch", "low", "medium", "high", "mobile"].flatMap((density) =>
        ["Open Sans", "Amplitude"].map((font) => ({
          accent,
          "action-font": font,
          corner,
          density,
          "heading-font": font,
          mode,
        })),
      ),
    ),
  ),
);

describe("removePalette", () => {
  it("keeps the value of every Salt token, whatever the provider's settings", () => {
    const differences: string[] = [];
    for (const settings of axes) {
      const salt = resolveAll(saltCss, settings);
      const result = resolveAll(themeCss, settings);
      expect(salt.size).toBeGreaterThan(1000);
      for (const [name, value] of salt) {
        const removed =
          name.startsWith("--salt-palette-") && !result.has(name);
        if (!removed && result.get(name) !== value) {
          differences.push(
            `${JSON.stringify(settings)} ${name}: ${value} => ${result.get(name)}`,
          );
        }
      }
    }
    expect(differences).toEqual([]);
  });

  it("keeps only the palette tokens that Salt components use", () => {
    const names = new Set(themeCss.match(/--salt-palette-[\w-]+/g));
    expect([...names].sort()).toEqual([
      "--salt-palette-corner",
      "--salt-palette-corner-strongest",
      "--salt-palette-corner-weak",
      "--salt-palette-corner-weaker",
    ]);
    expect(theme.removed).toBeGreaterThan(100);
  });

  it("applies only under a provider that names the theme", () => {
    postcss.parse(themeCss).walkRules((rule) => {
      if (rule.parent?.type === "atrule") return;
      for (const selector of rule.selectors) {
        expect(selector).toMatch(/^\.salt-theme\.my-theme/);
      }
    });
  });
});
