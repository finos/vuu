import { Button, Input, Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import type { TypedComponentTemplate } from "@vuu-ui/grid-layout";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import {
  WorkspaceDragSourceScope,
  useWorkspace,
  useWorkspaceDragSource,
} from "@vuu-ui/core/workspace";
import { useEffect, useMemo, useState } from "react";
import { VUU_TABLE_COMPONENT_TYPE } from "./VuuTablePanel";

const byModuleThenName = (a: VuuTable, b: VuuTable) =>
  a.module.localeCompare(b.module) || a.table.localeCompare(b.table);

const groupByModule = (tables: VuuTable[]) => {
  const groups = new Map<string, VuuTable[]>();
  for (const table of tables) {
    groups.set(table.module, [...(groups.get(table.module) ?? []), table]);
  }
  return groups;
};

const TableListItem = ({ module, table }: VuuTable) => {
  const template = useMemo<TypedComponentTemplate>(
    () => ({
      component: {
        settings: { module, table },
        type: VUU_TABLE_COMPONENT_TYPE,
        version: 1,
      },
      label: table,
    }),
    [module, table],
  );
  const dragSource = useWorkspaceDragSource(template);
  const { addToActiveWorkspace } = useWorkspace();
  return (
    <li
      {...dragSource}
      className="vuuExplorerTables-item"
      title={`${module}.${table}`}
    >
      <Button
        appearance="transparent"
        aria-label={`Open ${module}.${table}`}
        className="vuuExplorerTables-open"
        onClick={() => addToActiveWorkspace(template)}
        sentiment="neutral"
      >
        <Icon name="box" />
        <Text>{table}</Text>
      </Button>
    </li>
  );
};

/** The server's tables, by module then name; undefined until they load. */
export const useTableList = () => {
  const { getServerAPI } = useData();
  const [tables, setTables] = useState<VuuTable[]>();
  useEffect(() => {
    let active = true;
    getServerAPI()
      .then((serverAPI) => serverAPI.getTableList())
      .then(
        ({ tables }) => active && setTables([...tables].sort(byModuleThenName)),
      );
    return () => {
      active = false;
    };
  }, [getServerAPI]);
  return tables;
};

/**
 * The server's tables, by module. Drag a table into a workspace to open it,
 * or select it to add it to the active workspace.
 */
export const TablesPanel = () => {
  const tables = useTableList();
  const [search, setSearch] = useState("");

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    return groupByModule(
      (tables ?? []).filter(({ table }) => table.toLowerCase().includes(term)),
    );
  }, [search, tables]);

  return (
    <div className="vuuExplorerTables">
      <div className="vuuExplorerTables-search">
        <Input
          inputProps={{ "aria-label": "Find a table" }}
          onChange={(evt) => setSearch((evt.target as HTMLInputElement).value)}
          placeholder={
            tables ? `Filter ${tables.length} tables` : "Find a table"
          }
          startAdornment={<Icon name="search" />}
          value={search}
        />
      </div>
      <WorkspaceDragSourceScope>
        <div className="vuuExplorerTables-list">
          {[...groups].map(([module, moduleTables]) => (
            <section aria-label={module} key={module}>
              <div className="vuuExplorerTables-module">
                <Text styleAs="label">{module}</Text>
                <Text color="secondary" styleAs="label">
                  {moduleTables.length}
                </Text>
              </div>
              <ul>
                {moduleTables.map((table) => (
                  <TableListItem key={table.table} {...table} />
                ))}
              </ul>
            </section>
          ))}
          {tables && groups.size === 0 ? (
            <Text color="secondary">No tables match "{search}"</Text>
          ) : null}
        </div>
      </WorkspaceDragSourceScope>
    </div>
  );
};
