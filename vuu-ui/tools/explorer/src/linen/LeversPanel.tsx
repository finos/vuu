import {
  Button,
  FormField,
  FormFieldLabel,
  Slider,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { type ReactNode, type SyntheticEvent, useMemo } from "react";
import { useLinenLevers } from "./LinenLevers";
import {
  LEVER_RANGES,
  type Levers,
  leverColours,
  type NumericLever,
  PRESETS,
  type Separation,
  type Typeface,
} from "./levers";

import leversPanelCss from "./LeversPanel.css";

const percent = (value: number) => `${Math.round(value * 100)}%`;
const degrees = (value: number) => `${value}°`;

const SEPARATIONS: { label: string; value: Separation }[] = [
  { label: "Lines", value: "lines" },
  { label: "Panels", value: "panels" },
  { label: "Cards", value: "cards" },
];

const TYPEFACES: { label: string; value: Typeface }[] = [
  { label: "Plex", value: "plex" },
  { label: "Source", value: "source" },
  { label: "Nunito", value: "nunito" },
  { label: "System", value: "system" },
];

const Section = ({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) => (
  <section className="vuuExplorerLevers-section">
    <Text className="vuuExplorerLevers-heading">{title}</Text>
    {children}
  </section>
);

const Choice = <T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
  value: T;
}) => (
  <ToggleButtonGroup
    aria-label={label}
    className="vuuExplorerLevers-choice"
    onChange={(evt: SyntheticEvent<HTMLButtonElement>) =>
      onChange(evt.currentTarget.value as T)
    }
    value={value}
  >
    {options.map((option) => (
      <ToggleButton key={option.value} value={option.value}>
        {option.label}
      </ToggleButton>
    ))}
  </ToggleButtonGroup>
);

/** Each preset's side panel, selection and accent, in light mode. */
const useSwatches = () =>
  useMemo(
    () =>
      PRESETS.map(({ levers }) => {
        const colours = leverColours(levers, "light");
        return [
          "--salt-color-background-marble-rgb",
          "--linen-color-selected",
          "--salt-color-accent-500",
        ].map((name) => ({ background: colours.get(name), name }));
      }),
    [],
  );

const same = (one: Levers, other: Levers) =>
  (Object.keys(one) as (keyof Levers)[]).every(
    (lever) => one[lever] === other[lever],
  );

/**
 * Makes a variant of the Linen theme from a few levers. Changes show at once
 * and are kept in the browser.
 */
export const LeversPanel = () => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    css: leversPanelCss,
    testId: "vuu-explorer-levers",
    window: targetWindow,
  });
  const linen = useLinenLevers();
  const swatches = useSwatches();
  if (!linen) {
    return (
      <Text className="vuuExplorerPanel-message" color="secondary">
        Choose the Linen theme to adjust it.
      </Text>
    );
  }
  const { levers, onChange } = linen;
  const change = (changed: Partial<Levers>) =>
    onChange({ ...levers, ...changed });

  const slider = (
    lever: NumericLever,
    label: string,
    name: string,
    format: (value: number) => string,
  ) => (
    <FormField className="vuuExplorerLevers-lever">
      <FormFieldLabel>
        <span className="vuuExplorerLevers-label">
          <span>{label}</span>
          <span aria-hidden>{format(levers[lever])}</span>
        </span>
      </FormFieldLabel>
      <Slider
        {...LEVER_RANGES[lever]}
        aria-label={name}
        data-lever={lever}
        decimalPlaces={3}
        format={format}
        onChange={(_, value) => change({ [lever]: value })}
        showTooltip={false}
        value={levers[lever]}
      />
    </FormField>
  );

  return (
    <div className="vuuExplorerLevers">
      <Section title="Start from">
        <div className="vuuExplorerLevers-presets">
          {PRESETS.map((preset, i) => (
            <Button
              appearance="bordered"
              aria-pressed={same(preset.levers, levers)}
              className="vuuExplorerLevers-preset"
              key={preset.name}
              onClick={() => onChange(preset.levers)}
              sentiment="neutral"
            >
              <span aria-hidden className="vuuExplorerLevers-swatch">
                {swatches[i].map(({ background, name }) => (
                  <span key={name} style={{ background }} />
                ))}
              </span>
              {preset.name}
            </Button>
          ))}
        </div>
      </Section>
      <Section title="Tint">
        {slider("tintHue", "Hue", "Tint hue", degrees)}
        {slider("tint", "Strength", "Tint strength", percent)}
      </Section>
      <Section title="Accent">
        {slider("accentHue", "Hue", "Accent hue", degrees)}
        {slider("accent", "Strength", "Accent strength", (value) =>
          percent(value / LEVER_RANGES.accent.max),
        )}
      </Section>
      <Section title="Contrast and status">
        {slider("contrast", "Contrast", "Contrast", (value) =>
          value > 0 ? `+${percent(value)}` : percent(value),
        )}
        {slider("status", "Status colours", "Status colours", percent)}
      </Section>
      <Section title="Shape">
        {slider("corner", "Corners", "Corners", (value) => `${value}px`)}
        <Choice
          label="Separation"
          onChange={(separation) => change({ separation })}
          options={SEPARATIONS}
          value={levers.separation}
        />
      </Section>
      <Section title="Typeface">
        <Choice
          label="Typeface"
          onChange={(typeface) => change({ typeface })}
          options={TYPEFACES}
          value={levers.typeface}
        />
      </Section>
    </div>
  );
};
