import { Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import type { TypedComponentTemplate } from "@vuu-ui/grid-layout";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import {
  WorkspaceDragSourceScope,
  useWorkspaceDragSource,
} from "@vuu-ui/workspace";
import { useEffect, useMemo, useState } from "react";
import { VUU_TABLE_COMPONENT_TYPE } from "./VuuTablePanel";

const byName = (a: VuuTable, b: VuuTable) =>
  a.table.localeCompare(b.table) || a.module.localeCompare(b.module);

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
  return (
    <li
      {...dragSource}
      className="vuuExplorerTableList-item"
      title={`${module}.${table}`}
    >
      <Text>{table}</Text>
      <Text color="secondary" styleAs="label">
        {module}
      </Text>
    </li>
  );
};

/**
 * The server's tables. Drag a table into a workspace to open it.
 */
export const TableList = () => {
  const { getServerAPI } = useData();
  const [tables, setTables] = useState<VuuTable[]>();

  useEffect(() => {
    let active = true;
    getServerAPI()
      .then((serverAPI) => serverAPI.getTableList())
      .then(({ tables }) => active && setTables([...tables].sort(byName)));
    return () => {
      active = false;
    };
  }, [getServerAPI]);

  return (
    <nav aria-label="Vuu tables" className="vuuExplorerTableList">
      <Text styleAs="label">Tables</Text>
      <WorkspaceDragSourceScope>
        <ul>
          {tables?.map((table) => (
            <TableListItem key={`${table.module}.${table.table}`} {...table} />
          ))}
        </ul>
      </WorkspaceDragSourceScope>
    </nav>
  );
};
