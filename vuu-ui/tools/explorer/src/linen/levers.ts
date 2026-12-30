import foundations from "./foundations.css?raw";

/*
 * The levers: a few values that make variants of Linen. Each colour in
 * foundations.css keeps its place in the theme and is moved by the levers, so
 * the default levers give Linen's own colours.
 *
 * Colours are moved in OKLab, where equal steps look equal: lightness, and two
 * axes of colour whose angle is the hue and whose length is the strength.
 */

export type Separation = "lines" | "panels" | "cards";
export type Typeface = "plex" | "source" | "nunito" | "system";

export interface Levers {
  /** The hue of the greys, in degrees. */
  tintHue: number;
  /** How tinted the greys are: 1 is Linen's tint, 0 is almost none. */
  tint: number;
  /** The hue of solid buttons, switches, focus and selection, in degrees. */
  accentHue: number;
  /** How colourful the accent is: 0 to 0.15. */
  accent: number;
  /** From -1, softer, to 1, stronger. */
  contrast: number;
  /** How colourful red, green, amber and blue are: 1 is Linen's. */
  status: number;
  /** The corners of controls, in px. */
  corner: number;
  /** What divides the panels. */
  separation: Separation;
  typeface: Typeface;
}

export const DEFAULT_LEVERS: Levers = {
  tintHue: 80,
  tint: 1,
  accentHue: 68,
  accent: 0.011,
  contrast: 0,
  status: 1,
  corner: 3,
  separation: "lines",
  typeface: "plex",
};

export const LEVER_RANGES = {
  tintHue: { max: 360, min: 0, step: 1 },
  tint: { max: 3, min: 0, step: 0.1 },
  accentHue: { max: 360, min: 0, step: 1 },
  accent: { max: 0.15, min: 0, step: 0.001 },
  contrast: { max: 1, min: -1, step: 0.05 },
  status: { max: 1.6, min: 0.4, step: 0.05 },
  corner: { max: 12, min: 0, step: 1 },
} as const;

export type NumericLever = keyof typeof LEVER_RANGES;

/** Sets of levers to start from. */
export const PRESETS: { levers: Levers; name: string }[] = [
  { levers: DEFAULT_LEVERS, name: "Linen flat" },
  {
    levers: {
      ...DEFAULT_LEVERS,
      corner: 6,
      separation: "panels",
      typeface: "source",
    },
    name: "Linen panels",
  },
  {
    levers: {
      ...DEFAULT_LEVERS,
      accent: 0.038,
      accentHue: 234,
      tint: 0.4,
      tintHue: 116,
    },
    name: "Pebble",
  },
  {
    levers: {
      ...DEFAULT_LEVERS,
      accent: 0.05,
      accentHue: 311,
      corner: 8,
      separation: "cards",
      tint: 0.5,
      tintHue: 331,
      typeface: "nunito",
    },
    name: "Heather",
  },
];

const FONT_FAMILIES: Record<Typeface, string> = {
  nunito: '"Nunito Sans", system-ui, sans-serif',
  plex: '"IBM Plex Sans", system-ui, sans-serif',
  source: '"Source Sans 3", system-ui, sans-serif',
  system: "system-ui, sans-serif",
};

export type Mode = "light" | "dark";
type Lab = [lightness: number, a: number, b: number];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const toLinear = (x: number) =>
  x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
const toGamma = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;

const linearRgb = (hex: string) =>
  [1, 3, 5].map((i) =>
    toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255),
  );

const hexToLab = (hex: string): Lab => {
  const [r, g, b] = linearRgb(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const labToLinearRgb = ([L, a, b]: Lab) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
};

/** Colours a screen can't show lose strength, never lightness. */
const labToHex = ([L, a, b]: Lab) => {
  let strength = 1;
  let rgb = labToLinearRgb([L, a, b]);
  while (strength > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) {
    strength = Math.max(0, strength - 0.04);
    rgb = labToLinearRgb([L, a * strength, b * strength]);
  }
  return `#${rgb
    .map((v) =>
      Math.round(255 * toGamma(clamp(v, 0, 1)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

const luminance = (hex: string) => {
  const [r, g, b] = linearRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The WCAG contrast ratio of two colours. */
export const contrastRatio = (one: string, other: string) => {
  const [lighter, darker] = [luminance(one), luminance(other)].sort(
    (a, b) => b - a,
  );
  return (lighter + 0.05) / (darker + 0.05);
};

/** How a colour follows the levers in one mode. */
interface Response {
  /** Its share of the accent's colour. The rest of its colour is tint. */
  accent?: number;
  /** Change in lightness for a strong accent, which is lighter or darker. */
  strongAccent?: number;
  /** Change in lightness when the panels are divided by space, not lines. */
  panels?: number;
  cards?: number;
}

interface Role {
  dark: Response;
  light: Response;
  /** How far its lightness follows the contrast lever, from the panel's. */
  reach: number;
  /** Red, green, amber or blue: follows the status lever, not the tint. */
  status?: boolean;
}

/** The parts colours play. Those with the same part move together. */
const ROLES = {
  accent: {
    dark: { accent: 0.67, strongAccent: -0.084 },
    light: { accent: 0.84, strongAccent: 0.106 },
    reach: 0.2,
  },
  avatar: {
    dark: { accent: 0.56, cards: 0.022 },
    light: { accent: 0.27, cards: -0.031 },
    reach: 0.3,
  },
  chosen: {
    dark: { accent: 0.38, cards: 0.025 },
    light: { accent: 0.14, cards: -0.01 },
    reach: 0.5,
  },
  control: { dark: { accent: 0.33 }, light: { accent: 0.24 }, reach: 0.4 },
  field: {
    dark: { accent: 0.16, cards: -0.083, panels: -0.033 },
    light: { cards: 0.034, panels: -0.012 },
    reach: 0.7,
  },
  ground: {
    dark: { accent: 0.13, cards: -0.019, panels: -0.017 },
    light: { cards: -0.028, panels: -0.044 },
    reach: 0.7,
  },
  header: {
    dark: { accent: 0.19, cards: -0.005, panels: -0.004 },
    light: { cards: 0.024, panels: 0.021 },
    reach: 0.7,
  },
  ink: { dark: { accent: 0.1 }, light: { accent: 0.23 }, reach: 0.15 },
  line: {
    dark: { accent: 0.24 },
    light: { cards: 0.02, panels: 0.006 },
    reach: 0.6,
  },
  mutedInk: { dark: { accent: 0.26 }, light: { accent: 0.26 }, reach: 0.4 },
  onSolid: {
    dark: { accent: 0.56, strongAccent: 0.017 },
    light: {},
    reach: 0,
  },
  panel: {
    dark: { accent: 0.18, cards: 0.021, panels: 0.022 },
    light: { cards: 0.004 },
    reach: 0,
  },
  selected: { dark: { accent: 0.6 }, light: { accent: 0.19 }, reach: 0.5 },
  selectionLine: {
    dark: { accent: 0.81 },
    light: { accent: 0.71 },
    reach: 0.35,
  },
  side: {
    dark: { accent: 0.19, cards: -0.014, panels: -0.043 },
    light: { cards: -0.025, panels: -0.012 },
    reach: 0.7,
  },
  soft: { dark: { accent: 0.38 }, light: { accent: 0.12 }, reach: 0.5 },
  solidStatus: { dark: {}, light: {}, reach: 0.25, status: true },
  softStatus: { dark: {}, light: {}, reach: 0.5, status: true },
  tooltip: {
    dark: { accent: 0.5, strongAccent: -0.036 },
    light: { accent: 0.77, strongAccent: 0.069 },
    reach: 0.15,
  },
  track: {
    dark: { accent: 0.17, cards: 0.002 },
    light: { cards: 0.012 },
    reach: 0.7,
  },
} satisfies Record<string, Role>;

type RoleName = keyof typeof ROLES;

/** The part each colour in foundations.css plays, by the start of its name. */
const ROLE_OF: [name: RegExp, role: RoleName][] = [
  [/^--salt-color-(black|white)-rgb$/, "ink"],
  [/^--salt-color-background-(snow|jet)-/, "panel"],
  [/^--salt-color-background-(marble|granite)-/, "side"],
  [/^--salt-color-background-(limestone|leather)-/, "header"],
  [/^--salt-color-gray-[1289]00-/, "chosen"],
  [/^--salt-color-gray-500-/, "control"],
  [/^--salt-color-gray-/, "mutedInk"],
  [/^--salt-color-accent-[1289]00$/, "soft"],
  [/^--salt-color-accent-/, "accent"],
  [/^--salt-color-on-solid$/, "onSolid"],
  [/^--salt-color-(red|green|orange|blue)-[1289]00-/, "softStatus"],
  [/^--salt-color-(red|green|orange|blue)-/, "solidStatus"],
  [/^--linen-color-ground$/, "ground"],
  [/^--linen-color-raised$/, "panel"],
  [/^--linen-color-(soft|disabled|label|highlighted)$/, "soft"],
  [/^--linen-color-track$/, "track"],
  [/^--linen-color-field$/, "field"],
  [/^--linen-color-avatar$/, "avatar"],
  [/^--linen-color-tooltip$/, "tooltip"],
  [/^--linen-color-(line|line-strong|line-weak|outline)$/, "line"],
  [/^--linen-color-zebra$/, "panel"],
  [/^--linen-color-selected$/, "selected"],
  [/^--linen-color-selection-line$/, "selectionLine"],
  [/^--linen-color-text-selected$/, "softStatus"],
];

interface Foundation {
  dark: string;
  light: string;
  name: string;
  role: Role;
}

const COLOUR =
  /(--[\w-]+):\s*(?:light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)|(#[\da-f]{6})|(\d+), (\d+), (\d+));/g;

/** Every colour foundations.css sets, with its part in the theme. */
export const FOUNDATIONS: Foundation[] = [...foundations.matchAll(COLOUR)].map(
  ([, name, light, dark, hex, ...rgb]) => {
    const both =
      hex ??
      `#${rgb.map((v) => Number(v).toString(16).padStart(2, "0")).join("")}`;
    const role = ROLE_OF.find(([pattern]) => pattern.test(name))?.[1];
    if (!role) throw Error(`levers: ${name} has no role`);
    return {
      dark: dark ?? both,
      light: light ?? both,
      name,
      role: ROLES[role],
    };
  },
);

type Pair = [front: string, behind: string, ratio: number];

const pairs = (ratio: number, fronts: string[], behinds: string[]) =>
  fronts.flatMap((front) =>
    behinds.map((behind): Pair => [front, behind, ratio]),
  );

const ramp = (step: number, ...colours: string[]) =>
  colours.map((colour) => `--salt-color-${colour}-${step}-rgb`);
const STATUSES = ["red", "green", "orange", "blue"];

/** What is read, or seen as an outline, against what, in each mode. */
export const PAIRS: Record<Mode, Pair[]> = {
  dark: [],
  light: [],
};
for (const [mode, m] of Object.entries({
  dark: {
    accentHover: "--salt-color-accent-300",
    chosen: ramp(800, "gray"),
    hover: ramp(900, "gray"),
    ink: "--salt-color-white-rgb",
    mutedInk: ramp(300, "gray"),
    page: ["jet", "granite", "leather"],
    softHover: ["--salt-color-accent-900", "--salt-color-accent-800"],
    statusBack: 900,
    statusInk: ramp(400, ...STATUSES),
  },
  light: {
    accentHover: "--salt-color-accent-700",
    chosen: ramp(200, "gray"),
    hover: ramp(100, "gray"),
    ink: "--salt-color-black-rgb",
    mutedInk: ramp(700, "gray"),
    page: ["snow", "marble", "limestone"],
    softHover: ["--salt-color-accent-100", "--salt-color-accent-200"],
    statusBack: 100,
    statusInk: ramp(600, ...STATUSES),
  },
})) {
  const page = m.page.map((name) => `--salt-color-background-${name}-rgb`);
  const panel = page[0];
  const linen = (...names: string[]) =>
    names.map((name) => `--linen-color-${name}`);
  PAIRS[mode as Mode] = [
    ...pairs(
      4.5,
      [m.ink],
      [
        ...page,
        ...linen("ground", "raised", "soft", "label", "avatar", "field"),
        ...linen("highlighted", "zebra", "selected", "text-selected"),
        ...m.chosen,
        ...m.hover,
        ...m.softHover,
        ...STATUSES.flatMap((status) => ramp(m.statusBack, status)),
      ],
    ),
    ...pairs(4.5, m.mutedInk, [
      ...page,
      ...linen("ground", "raised", "soft", "track", "field"),
      ...linen("highlighted", "zebra", "selected"),
      ...m.hover,
    ]),
    ...pairs(4.5, m.statusInk, [
      panel,
      ...linen("raised", "zebra", "selected"),
    ]),
    ...STATUSES.flatMap((status, i) =>
      pairs(4.5, [m.statusInk[i]], ramp(m.statusBack, status)),
    ),
    ...pairs(
      4.5,
      [
        "--salt-color-accent-500",
        m.accentHover,
        "--linen-color-tooltip",
        ...STATUSES.map((status) => `--salt-color-${status}-500`),
      ],
      ["--salt-color-on-solid"],
    ),
    ...pairs(3, ["--salt-color-gray-500-rgb"], [panel]),
    ...pairs(3, ["--salt-color-accent-500"], page),
    ...pairs(
      3,
      ["--linen-color-selection-line"],
      [panel, ...linen("selected")],
    ),
  ];
}

const direction = (hue: number, length: number) => [
  length * Math.cos((hue * Math.PI) / 180),
  length * Math.sin((hue * Math.PI) / 180),
];

/** The strength of a tint of 1. */
const TINT = 0.01;

/** The ratio a pair must reach: what's asked, or Linen's own if it's less. */
const RATIOS: Record<Mode, number[]> = (() => {
  const own = (mode: Mode) => {
    const colours = new Map(FOUNDATIONS.map((f) => [f.name, f[mode]]));
    return PAIRS[mode].map(([front, behind, ratio]) => {
      const [one, other] = [colours.get(front), colours.get(behind)];
      if (!one || !other) throw Error(`levers: no ${front} or ${behind}`);
      return Math.min(ratio, contrastRatio(one, other));
    });
  };
  return { dark: own("dark"), light: own("light") };
})();

/** The theme's colours in one mode, as hex, by the name of their setting. */
export const leverColours = (levers: Levers, mode: Mode) => {
  const tint = direction(levers.tintHue, levers.tint * TINT);
  const accent = direction(levers.accentHue, levers.accent);
  const ownTint = direction(DEFAULT_LEVERS.tintHue, TINT);
  const ownAccent = direction(DEFAULT_LEVERS.accentHue, DEFAULT_LEVERS.accent);
  const strongAccent = clamp(
    (levers.accent - DEFAULT_LEVERS.accent) / 0.022,
    0,
    1,
  );

  const labs = new Map<string, Lab>();
  for (const { name, role, [mode]: hex } of FOUNDATIONS) {
    const [L, a, b] = hexToLab(hex);
    const response: Response = role[mode];
    const separation =
      levers.separation === "lines" ? 0 : (response[levers.separation] ?? 0);
    const lightness =
      L + separation + strongAccent * (response.strongAccent ?? 0);
    if (role.status) {
      labs.set(name, [lightness, a * levers.status, b * levers.status]);
      continue;
    }
    // Its share of the accent, then as much tint as makes up its own strength.
    const accentShare = response.accent ?? 0;
    const tintShare = Math.max(
      0,
      (Math.hypot(a, b) - accentShare * DEFAULT_LEVERS.accent) / TINT,
    );
    const moved = (own: number, axis: 0 | 1) =>
      own +
      tintShare * (tint[axis] - ownTint[axis]) +
      accentShare * (accent[axis] - ownAccent[axis]);
    labs.set(name, [lightness, moved(a, 0), moved(b, 1)]);
  }

  const panelName = `--salt-color-background-${mode === "light" ? "snow" : "jet"}-rgb`;
  const panel = labs.get(panelName)?.[0] ?? 0;
  for (const { name, role } of FOUNDATIONS) {
    const lab = labs.get(name);
    if (lab) {
      const stretch = 1 + role.reach * levers.contrast;
      lab[0] = clamp(panel + (lab[0] - panel) * stretch, 0.08, 1);
    }
  }
  const colours = new Map(
    [...labs].map(([name, lab]) => [name, labToHex(lab)]),
  );

  // Text and outlines too close to what's behind them move away from it.
  for (let pass = 0; pass < 3; pass++) {
    PAIRS[mode].forEach(([front, behind], i) => {
      const lab = labs.get(front);
      const back = colours.get(behind);
      if (!lab || !back) return;
      let hex = colours.get(front) ?? labToHex(lab);
      const step = luminance(hex) < luminance(back) ? -0.004 : 0.004;
      for (
        let n = 0;
        n < 120 && contrastRatio(hex, back) < RATIOS[mode][i] - 0.001;
        n++
      ) {
        lab[0] = clamp(lab[0] + step, 0, 1);
        hex = labToHex(lab);
      }
      colours.set(front, hex);
    });
  }
  return colours;
};

const rgbTriple = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(", ");

/** The stylesheet that sets the theme's foundations from the levers. */
export const leversToCss = (levers: Levers) => {
  const { corner } = levers;
  const rule = (attribute: string, settings: [string, string][]) =>
    `.salt-theme.explorer-theme.linen-theme[${attribute}] {\n${settings
      .map(([name, value]) => `  ${name}: ${value};\n`)
      .join("")}}\n`;
  const colours = (mode: Mode) =>
    rule(
      `data-mode="${mode}"`,
      [...leverColours(levers, mode)].map(([name, hex]) => [
        name,
        name.endsWith("-rgb") ? rgbTriple(hex) : hex,
      ]),
    );
  return [
    colours("light"),
    colours("dark"),
    rule("data-corner", [
      ["--salt-palette-corner-weaker", `${Math.round((corner * 2) / 3)}px`],
      ["--salt-palette-corner-weak", `${corner}px`],
      ["--salt-palette-corner", `${Math.round((corner * 4) / 3)}px`],
      // Selected rows keep a rounded outline when controls have square corners.
      ["--linen-corner-selection", `${Math.round(2.6 + 0.42 * corner)}px`],
      ["--linen-fontFamily", FONT_FAMILIES[levers.typeface]],
    ]),
  ].join("");
};

const isOneOf = <T extends string>(
  value: unknown,
  options: Record<T, unknown>,
) => typeof value === "string" && value in options;

const SEPARATIONS: Record<Separation, true> = {
  cards: true,
  lines: true,
  panels: true,
};

/** Levers kept earlier, with the default for any that can't be used. */
export const parseLevers = (text: string | null): Levers => {
  let kept: Partial<Record<keyof Levers, unknown>> | null = null;
  try {
    kept = JSON.parse(text ?? "null");
  } catch {
    // Not JSON: the defaults.
  }
  const levers = { ...DEFAULT_LEVERS };
  if (typeof kept !== "object" || kept === null) return levers;
  for (const lever of Object.keys(LEVER_RANGES) as NumericLever[]) {
    const value = kept[lever];
    const { max, min } = LEVER_RANGES[lever];
    if (typeof value === "number" && value >= min && value <= max) {
      levers[lever] = value;
    }
  }
  if (isOneOf(kept.separation, SEPARATIONS)) {
    levers.separation = kept.separation as Separation;
  }
  if (isOneOf(kept.typeface, FONT_FAMILIES)) {
    levers.typeface = kept.typeface as Typeface;
  }
  return levers;
};
