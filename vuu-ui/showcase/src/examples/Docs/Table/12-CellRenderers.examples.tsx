import { Button } from "@salt-ds/core";
import { Table, useRowAction } from "@vuu-ui/vuu-table";
import type {
  ColumnDescriptor,
  DataRow,
  RowActionHandler,
  TableCellRendererProps,
  TableConfig,
} from "@vuu-ui/vuu-table-types";
import {
  dataAndColumnUnchanged,
  isColumnTypeRenderer,
  isTypeDescriptor,
  registerComponent,
} from "@vuu-ui/vuu-utils";
import { type MouseEvent, memo, useMemo, useState } from "react";
import { useStockDataSource } from "./sample-data";

import "./12-CellRenderers.css";

const getMax = ({ type }: ColumnDescriptor) => {
  if (isTypeDescriptor(type) && isColumnTypeRenderer(type.renderer)) {
    return Number(type.renderer.componentProps?.max ?? 100);
  }
  return 100;
};

const BarCell = memo(function BarCell({
  column,
  dataRow,
}: TableCellRendererProps) {
  const value = dataRow[column.name] as number;
  const percent = Math.min(100, (value / getMax(column)) * 100);
  return (
    <div className="docs-bar-cell">
      <div className="docs-bar-cell-bar" style={{ width: `${percent}%` }} />
      <span>{column.valueFormatter(value)}</span>
    </div>
  );
}, dataAndColumnUnchanged);

registerComponent("docs.bar-cell", BarCell, "cell-renderer", {
  description: "A bar showing the value as a share of a maximum",
  label: "Bar",
  serverDataType: ["int", "long", "double"],
});

const barCellConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    {
      name: "volume",
      label: "Volume",
      serverDataType: "long",
      type: {
        name: "number",
        renderer: { name: "docs.bar-cell", componentProps: { max: 75_000_000 } },
      },
      width: 160,
    },
  ],
  rowSeparators: true,
};

export const RendererWithOptions = () => {
  const dataSource = useStockDataSource();
  return (
    <Table
      config={barCellConfig}
      dataSource={dataSource}
      height={300}
      width={440}
    />
  );
};

const RangeCell = ({ dataRow }: TableCellRendererProps) => {
  const price = dataRow.price as number;
  const change = dataRow.change as number;
  return (
    <span>{`${(price / (1 + change)).toFixed(2)} → ${price.toFixed(2)}`}</span>
  );
};

registerComponent("docs.range-cell", RangeCell, "cell-renderer", {
  userCanAssign: false,
});

const clientColumnConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    {
      name: "range",
      label: "Previous → last",
      source: "client",
      sortable: false,
      allowColumnHeaderMenu: false,
      type: { name: "string", renderer: { name: "docs.range-cell" } },
      width: 180,
    },
  ],
  rowSeparators: true,
};

export const SeveralValuesInOneCell = () => {
  const dataSource = useStockDataSource();
  return (
    <Table
      config={clientColumnConfig}
      dataSource={dataSource}
      height={300}
      width={460}
    />
  );
};

const WatchCell = ({ dataRow }: TableCellRendererProps) => {
  const watch = useRowAction("watch");
  const handleClick = (evt: MouseEvent<HTMLButtonElement>) => {
    // the click is for the button, it shouldn't select the row as well
    evt.stopPropagation();
    watch("watch", dataRow);
  };
  return (
    <Button
      appearance="transparent"
      aria-label={`Watch ${dataRow.name}`}
      className="docs-watch-button"
      onClick={handleClick}
    >
      Watch
    </Button>
  );
};

registerComponent("docs.watch-cell", WatchCell, "cell-renderer", {
  userCanAssign: false,
});

const rowActionConfig: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", width: 90 },
    { name: "name", label: "Name", width: 170 },
    { name: "price", label: "Price" },
    {
      name: "watch",
      label: "",
      source: "client",
      sortable: false,
      allowColumnHeaderMenu: false,
      type: { name: "string", renderer: { name: "docs.watch-cell" } },
      width: 80,
    },
  ],
  rowSeparators: true,
};

export const RowActions = () => {
  const dataSource = useStockDataSource();
  const [watched, setWatched] = useState<string[]>([]);
  const rowActionHandlers = useMemo<Record<string, RowActionHandler>>(
    () => ({
      watch: (_actionId, dataRow: DataRow) =>
        setWatched((rics) => Array.from(new Set(rics).add(dataRow.key))),
    }),
    [],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Table
        config={rowActionConfig}
        dataSource={dataSource}
        height={300}
        rowActionHandlers={rowActionHandlers}
        width={460}
      />
      <div aria-live="polite">{`Watching: ${watched.join(", ") || "none"}`}</div>
    </div>
  );
};
