import type { SessionDataSourceOverrides } from "@vuu-ui/vuu-data-types";
import { Text } from "@salt-ds/core";
import {
  ENTITY_LIMIT_METRICS,
  ENTITY_LIMITS_TABLE,
  limitsSchemas,
} from "@vuu-ui/vuu-data-test";
import {
  DataSourceStats,
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  type EditableTableMode,
  EditableTableToolbar,
  TableEditorModeToggle,
  TableEditorUndoButton,
} from "@vuu-ui/vuu-table-extras";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/vuu-utils";
import { useMemo, useState } from "react";
import { useSaveError } from "./useSaveError";

import "./TraderLimits.css";

/**
 * The tree column is the first visible column, the entity name. Each metric
 * shows the entity's own value, which can be edited. Where an entity sets
 * none, the value it inherits is shown instead, from the metric's effective
 * column, which the server resolves.
 */
const entityLimitColumns: ColumnDescriptor[] = [
  { name: "entity_id", hidden: true },
  { name: "parent_id", hidden: true },
  { name: "name", label: "Entity", width: 220 },
  { name: "entity_type", label: "Type", width: 100, editable: false },
  ...ENTITY_LIMIT_METRICS.flatMap(({ column, effectiveColumn, label }) => [
    {
      name: column,
      label,
      required: false,
      type: {
        name: "number",
        formatting: { decimals: 0 },
        renderer: {
          name: "inherited-value-cell",
          associatedField: effectiveColumn,
        },
      },
      width: 160,
    },
    { name: effectiveColumn, hidden: true },
  ]),
].map((column) => ({
  ...column,
  serverDataType: limitsSchemas.entityLimits.columns.find(
    ({ name }) => name === column.name,
  )?.serverDataType,
})) as ColumnDescriptor[];

const columnNames = entityLimitColumns.map(({ name }) => name);

/** vuuMsg names a cap the row breaks. */
const sessionConfig: SessionDataSourceOverrides = {
  columns: [...columnNames, "vuuMsg"],
};

const tableConfig = (mode: EditableTableMode): TableConfig => ({
  columns:
    mode === "view"
      ? entityLimitColumns
      : entityLimitColumns.concat({
          name: "vuuMsg",
          label: "Message",
          serverDataType: "string",
          width: 320,
        }),
  rowSeparators: true,
  zebraStripes: true,
});

export interface EntityLimitsPageProps {
  /** Rows at this depth and above start expanded, 1 is the Firm. */
  openDepth?: number;
}

/**
 * Limits by entity, as a tree: Firm, legal entities, desks, then books and
 * traders. A value set on an entity applies to every entity below it that
 * doesn't set its own. Max order quantity, Max order notional and Orders per
 * second are overrides: the nearest value applies, higher or lower. VaR and
 * Drawdown are caps: an entity can only go lower than its parent.
 *
 * A value an entity inherits is shown in italics. In Edit mode, changes are
 * made in a session table, and the inherited values update as you go. Clear
 * an entity's own value to inherit again. A value that breaks a cap is named
 * in the Message column; Save saves nothing until every cap is kept.
 *
 * Setting a value that entities below don't take, because they set their
 * own, asks whether to keep theirs or reset them. Drag, or Shift+click,
 * to select a block of cells: type a value and press Enter to set them all,
 * or Delete to clear them. Undo, or Ctrl+Z, undoes the latest change.
 */
export const EntityLimitsPage = ({ openDepth = 3 }: EntityLimitsPageProps) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: columnNames,
        session: sessionConfig,
        table: ENTITY_LIMITS_TABLE,
        tree: { parentColumn: "parent_id", openDepth },
      }),
    [VuuDataSource, openDepth],
  );
  const [mode, setMode] = useState<EditableTableMode>("view");
  const saveError = useSaveError();
  const config = useMemo(() => tableConfig(mode), [mode]);

  return (
    <div className="TraderLimits">
      <div className="TraderLimits-main">
        <div className="TraderLimits-header">
          <Text styleAs="h2">Entity limits</Text>
        </div>
        <Text>
          The Vuu server does not support tree tables yet. Run against a Vuu
          server, this table shows the entities as a flat set of rows.
        </Text>
        {saveError.banner}
        <EditableTableContainer
          dataSource={dataSource}
          {...saveError.handlers}
          mode={mode}
          onModeChange={setMode}
        >
          <EditableTableToolbar>
            <TableEditorModeToggle />
            {mode === "edit" ? <TableEditorUndoButton /> : null}
          </EditableTableToolbar>
          <EditableTable
            allowCellBlockEditing
            className="TraderLimits-table"
            config={config}
            undoColumn
          />
          <EditableTableFooter>
            <DataSourceStats dataSource={dataSource} />
          </EditableTableFooter>
        </EditableTableContainer>
      </div>
    </div>
  );
};
