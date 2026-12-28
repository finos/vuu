import { Button, StackLayout } from "@salt-ds/core";
import type { TypedComponentTemplate } from "@vuu-ui/grid-layout";
import type { VuuTableName } from "@vuu-ui/vuu-data-test";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import {
  type NamedWorkspaceDefinitionV1,
  useWorkspace,
  useWorkspaceDragSource,
} from "@vuu-ui/core/workspace";
import { useMemo } from "react";
import { createFilterTableWorkspace } from "../../VuuFeatures/filterTablePanel";

const paletteTables: VuuTableName[] = [
  "instruments",
  "instrumentPrices",
  "orders",
  "parentOrders",
];

const createdAt = "2026-01-01T00:00:00.000Z";

export const systemWorkspaces: NamedWorkspaceDefinitionV1[] = [
  {
    createdAt,
    id: "instruments",
    name: "Instruments",
    snapshot: createFilterTableWorkspace("instruments"),
    updatedAt: createdAt,
    version: 1,
  },
  {
    createdAt,
    id: "orders",
    name: "Orders",
    snapshot: createFilterTableWorkspace("orders"),
    updatedAt: createdAt,
    version: 1,
  },
];

const TablePaletteItem = ({ table }: { table: VuuTableName }) => {
  const template = useMemo<TypedComponentTemplate>(
    () => ({
      component: { settings: { table }, type: "filter-table", version: 1 },
      label: table,
    }),
    [table],
  );
  const dragSource = useWorkspaceDragSource(template);
  return (
    <div {...dragSource} className="vuuLayoutComponentsPanel-item">
      <Icon name="draggable" size={18} />
      {table}
    </div>
  );
};

/** Tables to drag into the workspace, each shown in a FilterTableFeature. */
export const TablePalette = () => (
  <StackLayout gap={0}>
    {paletteTables.map((table) => (
      <TablePaletteItem key={table} table={table} />
    ))}
  </StackLayout>
);

/** Opens one of the workspaces supplied with the application. */
export const WorkspaceList = () => {
  const { openSystemWorkspace } = useWorkspace();
  return (
    <StackLayout gap={1} padding={1}>
      {systemWorkspaces.map((definition) => (
        <Button
          key={definition.id}
          onClick={() => openSystemWorkspace(definition)}
        >
          {definition.name}
        </Button>
      ))}
    </StackLayout>
  );
};
