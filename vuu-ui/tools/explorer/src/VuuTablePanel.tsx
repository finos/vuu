import type { GridComponentSettingsCodec } from "@vuu-ui/grid-layout";
import { useData } from "@vuu-ui/core";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { WorkspaceComponentRegistration } from "@vuu-ui/core/workspace";
import VuuFilterTableFeature from "feature-vuu-filter-table";
import { useEffect, useState } from "react";
import { MessagesAction } from "./message-log";
import { VUU_TABLE_COMPONENT_TYPE } from "./vuuTableComponentType";

export { VUU_TABLE_COMPONENT_TYPE };

export interface VuuTablePanelSettings {
  readonly module: string;
  readonly table: string;
}

const isVuuTablePanelSettings = (
  value: unknown,
): value is VuuTablePanelSettings =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as VuuTablePanelSettings).module === "string" &&
  typeof (value as VuuTablePanelSettings).table === "string";

const vuuTablePanelCodec: GridComponentSettingsCodec<VuuTablePanelSettings> = {
  decode: (value) =>
    isVuuTablePanelSettings(value)
      ? { ok: true, value }
      : {
          error: {
            code: "INVALID_VUU_TABLE",
            message: "a Vuu table panel requires a module and a table",
            path: "$",
          },
          ok: false,
        },
  encode: ({ module, table }) => ({ ok: true, value: { module, table } }),
  isSettings: isVuuTablePanelSettings,
  version: 1,
};

/**
 * A Vuu table in a workspace panel. The schema is fetched from the server
 * each time the panel mounts, so it is never stale.
 */
const VuuTablePanel = ({
  componentId,
  module,
  table,
}: VuuTablePanelSettings & { componentId: string }) => {
  const { getServerAPI } = useData();
  const [schema, setSchema] = useState<TableSchema>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    getServerAPI()
      .then((serverAPI) => serverAPI.getTableSchema({ module, table }))
      .then(
        (tableSchema) => active && setSchema(tableSchema),
        (err) => active && setError(String(err)),
      );
    return () => {
      active = false;
    };
  }, [getServerAPI, module, table]);

  if (error) {
    return <div className="vuuExplorerPanel-message">{error}</div>;
  }
  if (!schema) {
    return null;
  }
  return (
    <VuuFilterTableFeature
      componentId={componentId}
      footerActions={<MessagesAction title={`${module}.${table}`} />}
      tableSchema={schema}
      title={table}
    />
  );
};

export const vuuTablePanelRegistration: WorkspaceComponentRegistration<VuuTablePanelSettings> =
  {
    codec: vuuTablePanelCodec,
    render: (settings, componentId) => (
      <VuuTablePanel {...settings} componentId={componentId} />
    ),
    type: VUU_TABLE_COMPONENT_TYPE,
  };
