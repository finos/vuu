import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { Table, useTableConfig } from "@vuu-ui/vuu-table";
import {
  ColumnPicker,
  ColumnSetPanel,
  ColumnSetSwitcher,
  type ColumnSetsState,
  getActiveColumnSetColumns,
  TabbedTableConfigPanel,
  useColumnSetModel,
} from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { ModalProvider } from "@vuu-ui/vuu-ui-controls";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";

import "./13-ColumnSettings.css";

const schema = getSchema("instrumentsExtended");

const initialConfig: TableConfig = {
  columns: [
    { name: "ric", serverDataType: "string" },
    { name: "description", serverDataType: "string", width: 160 },
    { name: "currency", serverDataType: "string" },
    { name: "price", serverDataType: "double" },
  ],
  rowSeparators: true,
};

const useInstruments = (config: TableConfig) => {
  const { VuuDataSource } = useData();
  return useMemo(
    () =>
      new VuuDataSource({
        columns: config.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource, config],
  );
};

export const WithColumnPicker = () => {
  const dataSource = useInstruments(initialConfig);
  const { columnModel, onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: schema.columns,
    config: initialConfig,
    dataSource,
  });

  return (
    <div className="docs-table-and-panel">
      <Table
        config={tableConfig}
        dataSource={dataSource}
        height={420}
        onConfigChange={onTableConfigChange}
        width={380}
      />
      <div className="docs-column-panel">
        <ColumnPicker columnModel={columnModel} />
      </div>
    </div>
  );
};

export const WithSettingsPanel = () => {
  const dataSource = useInstruments(initialConfig);
  const {
    columnModel,
    onTableConfigChange,
    onTableDisplayAttributeChange,
    tableConfig,
  } = useTableConfig({
    availableColumns: schema.columns,
    config: initialConfig,
    dataSource,
  });

  return (
    <ModalProvider>
      <div className="docs-table-and-panel">
        <Table
          config={tableConfig}
          dataSource={dataSource}
          height={480}
          onConfigChange={onTableConfigChange}
          width={380}
        />
        <div className="docs-column-panel">
          <TabbedTableConfigPanel
            columnModel={columnModel}
            config={tableConfig}
            onDisplayAttributeChange={onTableDisplayAttributeChange}
            vuuTable={schema.table}
          />
        </div>
      </div>
    </ModalProvider>
  );
};

const columnSet = (name: string, ...columns: string[]) => ({
  name,
  columns,
  savedColumns: columns,
});

const defaultColumnSets: ColumnSetsState = {
  activeColumnSet: "Pricing",
  columnSets: [
    columnSet("Pricing", "ric", "description", "currency", "price"),
    columnSet("Reference", "ric", "isin", "exchange", "lotSize"),
  ],
};

const columnSetsConfig: TableConfig = {
  columns: getActiveColumnSetColumns(defaultColumnSets, schema.columns) ?? [],
  rowSeparators: true,
};

export const WithColumnSets = () => {
  const dataSource = useInstruments(columnSetsConfig);
  const [saved, setSaved] = useState(defaultColumnSets);
  const { columnModel, onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: schema.columns,
    config: columnSetsConfig,
    dataSource,
  });
  const columnSetModel = useColumnSetModel({
    columnModel,
    defaultColumnSets,
    onChange: setSaved,
  });

  return (
    <ModalProvider>
      <ColumnSetSwitcher columnSetModel={columnSetModel} />
      <div className="docs-table-and-panel">
        <Table
          config={tableConfig}
          dataSource={dataSource}
          height={480}
          onConfigChange={onTableConfigChange}
          width={380}
        />
        <div className="docs-column-panel">
          <ColumnSetPanel columnSetModel={columnSetModel} />
        </div>
      </div>
      <div aria-live="polite">
        {saved.columnSets
          .map(({ name, columns }) => `${name}: ${columns.length} columns`)
          .join(", ")}
      </div>
    </ModalProvider>
  );
};
