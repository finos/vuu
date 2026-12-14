import { Text } from "@salt-ds/core";
import { Table } from "@vuu-ui/vuu-table";
import cx from "clsx";
import type { HTMLAttributes } from "react";
import { config, useInstruments } from "./sample-data";
import "./02-ComponentVariables.examples.css";

const Executions = ({ className }: { className?: string }) => {
  const dataSource = useInstruments();
  return (
    <section className={cx("docs-theming-panel", className)}>
      <Table
        autoSelectFirstRow
        config={config}
        dataSource={dataSource}
        height={160}
      />
    </section>
  );
};

/**
 * Variables set on one section of the page, and the same section without them.
 * @tags data-consumer
 */
export const OneSection = () => (
  <div className="docs-theming-columns">
    <Executions />
    <Executions className="docs-executions" />
  </div>
);

interface StatTileProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  trend?: "up" | "down";
  value: string;
}

const StatTile = ({
  className,
  label,
  trend,
  value,
  ...htmlAttributes
}: StatTileProps) => (
  <div
    {...htmlAttributes}
    className={cx(
      "docs-statTile",
      { "docs-statTile-up": trend === "up" },
      { "docs-statTile-down": trend === "down" },
      className,
    )}
  >
    <Text styleAs="label">{label}</Text>
    <Text styleAs="h3">{value}</Text>
  </div>
);

const StatTiles = () => (
  <>
    <StatTile label="Open orders" value="128" />
    <StatTile label="Gains" trend="up" value="+42,100" />
    <StatTile label="Losses" trend="down" value="-18,350" />
  </>
);

/** A component with CSS variables of its own, as it comes and customised. */
export const OwnVariables = () => (
  <>
    <div className="docs-theming-row">
      <StatTiles />
    </div>
    <div className="docs-theming-row docs-riskPage">
      <StatTiles />
    </div>
  </>
);
