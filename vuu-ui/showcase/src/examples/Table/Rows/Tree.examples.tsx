import { useData } from "@vuu-ui/core";
import {
  DataEditingProvider,
  DirectEditSession,
} from "@vuu-ui/vuu-data-editing";
import { LocalDataSourceProvider, getSchema } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useMemo } from "react";

const schema = getSchema("TestTree");

const config: TableConfig = {
  columns: [
    { name: "name", width: 220 },
    { name: "id", hidden: true },
    { name: "parentId", hidden: true },
    {
      name: "maxQuantity",
      editable: true,
      type: { name: "number", renderer: { name: "input-cell" } },
    },
    {
      name: "maxNotional",
      editable: true,
      type: { name: "number", renderer: { name: "input-cell" } },
    },
  ],
  rowSeparators: true,
  zebraStripes: true,
};

const EditableTreeTemplate = ({ openDepth = 2 }: { openDepth?: number }) => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        table: schema.table,
        tree: { parentColumn: "parentId", openDepth },
      }),
    [VuuDataSource, openDepth],
  );
  const editSession = useMemo(
    () => new DirectEditSession({ dataSource }),
    [dataSource],
  );

  return (
    <DataEditingProvider editSession={editSession}>
      <Table
        config={config}
        dataSource={dataSource}
        height={400}
        renderBufferSize={10}
        width={600}
      />
    </DataEditingProvider>
  );
};

/**
 * Rows form a tree through their parentId column. The first column shows the
 * tree; every row, parent or leaf, is a real data row whose limits can be
 * edited. Shift+ArrowRight and Shift+ArrowLeft on the name cell expand and
 * collapse a row.
 *
 * The tree option is experimental, local only: the Vuu server does not
 * support it yet.
 * @title Editable tree
 */
export const EditableTree = ({ openDepth }: { openDepth?: number }) => (
  <LocalDataSourceProvider>
    <EditableTreeTemplate openDepth={openDepth} />
  </LocalDataSourceProvider>
);
