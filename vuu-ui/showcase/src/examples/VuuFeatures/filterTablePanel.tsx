import type { GridComponentSettingsCodec } from "@vuu-ui/grid-layout";
import { getSchema, type VuuTableName } from "@vuu-ui/vuu-data-test";
import {
  type WorkspaceSnapshotV1,
  createWorkspaceComponentRegistries,
} from "@vuu-ui/workspace";
import FilterTableFeature from "../../features/FilterTable.feature";

interface FilterTablePanelSettings {
  readonly table: VuuTableName;
}

const isFilterTablePanelSettings = (
  value: unknown,
): value is FilterTablePanelSettings =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as FilterTablePanelSettings).table === "string";

const filterTablePanelCodec: GridComponentSettingsCodec<FilterTablePanelSettings> =
  {
    decode: (value) =>
      isFilterTablePanelSettings(value)
        ? { ok: true, value }
        : {
            error: {
              code: "INVALID_FILTER_TABLE",
              message: "filter table settings require a table",
              path: "$",
            },
            ok: false,
          },
    encode: (value) => ({ ok: true, value: { ...value } }),
    isSettings: isFilterTablePanelSettings,
    version: 1,
  };

/** Renders `filter-table` components in a @vuu-ui/workspace. */
export const filterTableRegistries = createWorkspaceComponentRegistries([
  {
    codec: filterTablePanelCodec,
    render: ({ table }, componentId) => (
      <FilterTableFeature
        componentId={componentId}
        tableSchema={getSchema(table)}
        title={table}
      />
    ),
    type: "filter-table",
  },
]);

/** A workspace with a single panel, a FilterTableFeature showing `table`. */
export const createFilterTableWorkspace = (
  table: VuuTableName,
): WorkspaceSnapshotV1 => {
  const panelId = `${table}-panel`;
  return {
    componentState: {},
    layout: {
      components: [
        { id: panelId, settings: { table }, type: "filter-table", version: 1 },
      ],
      kind: "grid-layout",
      layout: {
        columns: ["1fr"],
        id: `${table}-workspace`,
        items: [
          {
            column: { span: 1, start: 1 },
            header: true,
            id: panelId,
            row: { span: 1, start: 1 },
            title: table,
          },
        ],
        placeholderIds: [],
        rows: ["1fr"],
        stacks: [],
      },
      version: 2,
    },
    version: 1,
  };
};
