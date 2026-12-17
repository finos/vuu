import { useData } from "@vuu-ui/core";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { Table, useTableConfig } from "@vuu-ui/vuu-table";
import {
  applyDataTypeDefaults,
  type DataFormattingDefaults,
  DataFormattingDefaultsPanel,
  TableSchemaViewer,
  TableSettings,
  TableSettingsSection,
} from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { Switch } from "@salt-ds/core";
import { useMemo, useState } from "react";

const bonds = getSchema("Bonds");

/**
 * The Table settings panel beside a table: changes apply to the table at
 * once. A host adds its own settings, here a Show section.
 */
export const TableSettingsBesideTable = () => {
  const { VuuDataSource } = useData();
  const [showFooter, setShowFooter] = useState(true);
  const initialConfig = useMemo<TableConfig>(
    () => ({
      columns: bonds.columns.slice(0, 12),
      columnDefaultWidth: 110,
      rowSeparators: true,
      zebraStripes: true,
    }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: initialConfig.columns.map(toColumnName),
        table: bonds.table,
      }),
    [VuuDataSource, initialConfig],
  );
  const { onTableDisplayAttributeChange, onTableConfigChange, tableConfig } =
    useTableConfig({
      availableColumns: bonds.columns,
      config: initialConfig,
      dataSource,
    });

  return (
    <div style={{ display: "flex", height: "100%", width: "100%" }}>
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <Table
          config={tableConfig}
          dataSource={dataSource}
          onConfigChange={onTableConfigChange}
          showColumnHeaderMenus={false}
        />
      </div>
      <TableSettings
        onDisplayAttributeChange={onTableDisplayAttributeChange}
        style={{
          borderLeft: "1px solid var(--salt-separable-primary-borderColor)",
          flex: "0 0 400px",
        }}
        tableDisplayAttributes={initialConfig}
      >
        <TableSettingsSection title="Show">
          <Switch
            checked={showFooter}
            label="Footer"
            onChange={() => setShowFooter((show) => !show)}
          />
        </TableSettingsSection>
      </TableSettings>
    </div>
  );
};

/** As a server sends it: a few columns editable, and range limits. */
const bondsSchema: TableSchema = {
  ...bonds,
  columns: bonds.columns.map((column) =>
    ["bidPrice", "askPrice", "trader"].includes(column.name)
      ? { ...column, editable: true }
      : column,
  ),
  rangeLimits: { maxRangeEnd: 1_000_000, maxRangeWidth: 10_000 },
};

const panelStyle = {
  border: "1px solid var(--salt-separable-primary-borderColor)",
  height: 700,
};

/** The schema of a table, as a table and as JSON, at a page's width. */
export const SchemaViewer = () => (
  <TableSchemaViewer
    style={{ ...panelStyle, width: 900 }}
    tableSchema={bondsSchema}
  />
);

/** In a context panel, 400px wide. */
export const SchemaViewerNarrow = () => (
  <TableSchemaViewer
    style={{ ...panelStyle, width: 400 }}
    tableSchema={bondsSchema}
  />
);

/**
 * Default data formatting beside a table: columns that don't set their own
 * take the defaults of their data type, at once.
 */
export const DefaultDataFormatting = () => {
  const { VuuDataSource } = useData();
  const [defaults, setDefaults] = useState<DataFormattingDefaults>({});
  const initialConfig = useMemo<TableConfig>(
    () => ({ columns: bonds.columns.slice(0, 12), columnDefaultWidth: 110 }),
    [],
  );
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: initialConfig.columns.map(toColumnName),
        table: bonds.table,
      }),
    [VuuDataSource, initialConfig],
  );
  const { onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: bonds.columns,
    config: initialConfig,
    dataSource,
  });
  const config = useMemo(
    () => ({
      ...tableConfig,
      columns: tableConfig.columns.map((column) =>
        applyDataTypeDefaults(column, defaults),
      ),
    }),
    [defaults, tableConfig],
  );

  return (
    <div style={{ display: "flex", height: "100%", width: "100%" }}>
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <Table
          config={config}
          dataSource={dataSource}
          onConfigChange={onTableConfigChange}
          showColumnHeaderMenus={false}
        />
      </div>
      <div
        style={{
          borderLeft: "1px solid var(--salt-separable-primary-borderColor)",
          flex: "0 0 400px",
        }}
      >
        <DataFormattingDefaultsPanel defaults={defaults} onChange={setDefaults} />
      </div>
    </div>
  );
};
