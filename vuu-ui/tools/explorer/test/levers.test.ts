// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  DEFAULT_LEVERS,
  FOUNDATIONS,
  leverColours,
  type Levers,
  leversToCss,
  type Mode,
  PAIRS,
  parseLevers,
  PRESETS,
} from "../src/linen/levers";

const MODES: Mode[] = ["light", "dark"];

/** The pairs of colours too close to read, by the ratio asked of them. */
const unreadable = (levers: Levers, mode: Mode, linen = DEFAULT_LEVERS) => {
  const colours = leverColours(levers, mode);
  const own = leverColours(linen, mode);
  const ratio = (from: Map<string, string>, front: string, behind: string) =>
    contrastRatio(from.get(front) ?? "", from.get(behind) ?? "");
  return PAIRS[mode].filter(
    ([front, behind, needed]) =>
      ratio(colours, front, behind) <
      Math.min(needed, ratio(own, front, behind)) - 0.01,
  );
};

describe("levers", () => {
  it("finds the colours in foundations.css", () => {
    expect(FOUNDATIONS.length).toBeGreaterThan(80);
  });

  it.each(MODES)("gives Linen's own colours by default, %s", (mode) => {
    const colours = leverColours(DEFAULT_LEVERS, mode);
    for (const foundation of FOUNDATIONS) {
      expect([foundation.name, colours.get(foundation.name)]).toEqual([
        foundation.name,
        foundation[mode],
      ]);
    }
  });

  it("keeps Linen's shape and typeface by default", () => {
    const css = leversToCss(DEFAULT_LEVERS);
    expect(css).toContain("--salt-palette-corner-weaker: 2px;");
    expect(css).toContain("--salt-palette-corner-weak: 3px;");
    expect(css).toContain("--salt-palette-corner: 4px;");
    expect(css).toContain("--linen-corner-selection: 4px;");
    expect(css).toContain('--linen-fontFamily: "IBM Plex Sans"');
  });

  it("keeps the selection outline rounded with square corners", () => {
    expect(leversToCss({ ...DEFAULT_LEVERS, corner: 0 })).toContain(
      "--linen-corner-selection: 3px;",
    );
  });

  it.each(PRESETS)("$name is readable", ({ levers }) => {
    for (const mode of MODES) expect(unreadable(levers, mode)).toEqual([]);
  });

  it.each(["lines", "panels", "cards"] as const)(
    "is readable at the ends of every lever, with %s",
    (separation) => {
      for (const mode of MODES)
        for (const contrast of [-1, 1])
          for (const tint of [0, 3])
            for (const accent of [0, 0.15])
              for (const status of [0.4, 1.6])
                for (const hue of [0, 90, 180, 270]) {
                  const levers = {
                    ...DEFAULT_LEVERS,
                    accent,
                    accentHue: (hue + 90) % 360,
                    contrast,
                    separation,
                    status,
                    tint,
                    tintHue: hue,
                  };
                  expect([levers, mode, unreadable(levers, mode)]).toEqual([
                    levers,
                    mode,
                    [],
                  ]);
                }
    },
    30_000,
  );

  it("reads kept levers, with the default for any it can't use", () => {
    const kept = { ...PRESETS[3].levers };
    expect(parseLevers(JSON.stringify(kept))).toEqual(kept);
    expect(parseLevers(null)).toEqual(DEFAULT_LEVERS);
    expect(parseLevers("{nope")).toEqual(DEFAULT_LEVERS);
    expect(
      parseLevers('{"corner":99,"separation":"moat","tint":0.5,"typeface":3}'),
    ).toEqual({ ...DEFAULT_LEVERS, tint: 0.5 });
  });
});
