import {
  Button,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema, LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import {
  EditableTable,
  EditableTableContainer,
  EditableTableFooter,
  EditableTableToolbar,
  TableEditorImportButton,
  TableEditorModeToggle,
  TableEditorTemplateButton,
  type TableEditorImportOptions,
  type TableEditorTemplateOptions,
  useCsvExport,
  useTableEditor,
} from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { type CSSProperties, useMemo } from "react";

import "./import-examples.css";

const schema = getSchema("TestEditEmpty");

/** Inline, as component tests do not apply the stylesheet. */
const EXAMPLE_STYLE: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  height: 360,
};

const config: TableConfig = {
  columns: [
    { name: "id", label: "Id", serverDataType: "string", width: 90 },
    { name: "description", label: "Description", serverDataType: "string" },
    { name: "quantity", label: "Quantity", serverDataType: "int", width: 90 },
    { name: "price", label: "Price", serverDataType: "double", width: 90 },
  ],
};

const template: TableEditorTemplateOptions = {
  columns: ["id", "description", "quantity", "price"],
  filename: "items-template.csv",
};

const importOptions: TableEditorImportOptions = {
  dialogTitle: "Import items",
};

/** Header in the file -> column of the table, for the template and the import. */
const headerMapping = {
  "Item Id": "id",
  "Item Description": "description",
  Qty: "quantity",
  "Unit Price": "price",
};

const mappedTemplate: TableEditorTemplateOptions = {
  columns: ["id", "description", "quantity", "price"],
  filename: "items-template.csv",
  headerMapping,
};

const mappedImport: TableEditorImportOptions = {
  dialogTitle: "Import items",
  headerMapping,
};

const useItems = () => {
  const { VuuDataSource } = useData();
  return useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );
};

const DefaultLayoutTable = () => (
  <EditableTableContainer
    config={config}
    csvImport={importOptions}
    csvTemplate={template}
    dataSource={useItems()}
    showInlineAddRow
  />
);

/**
 * The default layout: Download template and Import are added to the
 * toolbar.
 */
export const DefaultLayout = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <DefaultLayoutTable />
    </div>
  </LocalDataSourceProvider>
);

/** Shown in the table while it has no rows, outside edit mode. */
const NoItems = () => {
  const { downloadTemplate, importItems } = useTableEditor() ?? {};
  return (
    <StackLayout
      align="center"
      className="ImportExample-empty"
      data-testid="no-items"
      gap={1}
    >
      <Text styleAs="h4">No items</Text>
      <Text>Download the template, fill it in and import it.</Text>
      <StackLayout direction="row" gap={1}>
        <Button onClick={downloadTemplate}>Download template</Button>
        <Button appearance="solid" onClick={importItems} sentiment="accented">
          Import items
        </Button>
      </StackLayout>
    </StackLayout>
  );
};

/**
 * An Actions menu. Import and the template come from the container; export
 * is the table's own feature, `useCsvExport`.
 */
const ActionsMenu = () => {
  const { dataSource, downloadTemplate, importItems } = useTableEditor() ?? {};
  const { exportCsv } = useCsvExport({ dataSource, tableConfig: config });
  return (
    <Menu>
      <MenuTrigger>
        <Button>Actions</Button>
      </MenuTrigger>
      <MenuPanel>
        <MenuItem onClick={importItems}>Import items</MenuItem>
        <MenuItem onClick={() => exportCsv({ filename: "items.csv" })}>
          Export items
        </MenuItem>
        <MenuItem onClick={downloadTemplate}>Download template</MenuItem>
      </MenuPanel>
    </Menu>
  );
};

const ComposedTable = () => {
  const { isEditing } = useTableEditor() ?? {};
  return (
    <>
      <EditableTableToolbar>
        <TableEditorModeToggle />
        <div className="ImportExample-spacer" />
        <ActionsMenu />
      </EditableTableToolbar>
      <EditableTable
        EmptyDisplay={isEditing ? undefined : NoItems}
        config={config}
        showColumnHeadersWhenEmpty
        showInlineAddRow
      />
      <EditableTableFooter />
    </>
  );
};

const ComposedLayoutTable = () => (
  <EditableTableContainer
    csvImport={importOptions}
    csvTemplate={template}
    dataSource={useItems()}
  >
    <ComposedTable />
  </EditableTableContainer>
);

/**
 * Your own layout: an Actions menu, and an empty state, call the
 * container's `importItems` and `downloadTemplate`.
 */
export const ActionsAndEmptyState = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <ComposedLayoutTable />
    </div>
  </LocalDataSourceProvider>
);

const ButtonsTable = () => (
  <EditableTableContainer
    csvImport={importOptions}
    csvTemplate={template}
    dataSource={useItems()}
  >
    <EditableTableToolbar>
      <TableEditorModeToggle />
      <div className="ImportExample-spacer" />
      <TableEditorTemplateButton />
      <TableEditorImportButton>Import items</TableEditorImportButton>
    </EditableTableToolbar>
    <EditableTable config={config} showInlineAddRow />
    <EditableTableFooter />
  </EditableTableContainer>
);

/** The ready-made buttons, in your own toolbar. */
export const ReadyMadeButtons = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <ButtonsTable />
    </div>
  </LocalDataSourceProvider>
);

const MappedHeadersTable = () => (
  <EditableTableContainer
    config={config}
    csvImport={mappedImport}
    csvTemplate={mappedTemplate}
    dataSource={useItems()}
    showInlineAddRow
  />
);

/**
 * The file has its own header names: the template and the import share one
 * `headerMapping`.
 */
export const MappedHeaders = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <MappedHeadersTable />
    </div>
  </LocalDataSourceProvider>
);

const generatedKeyImport: TableEditorImportOptions = {
  dialogTitle: "Import items",
  serverGeneratedKey: true,
};

const GeneratedKeysTable = () => (
  <EditableTableContainer
    config={config}
    csvImport={generatedKeyImport}
    csvTemplate
    dataSource={useItems()}
  />
);

/** The server generates each row's key, so it is not in the template or file. */
export const GeneratedKeys = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <GeneratedKeysTable />
    </div>
  </LocalDataSourceProvider>
);

const DirectEditingTable = () => (
  <EditableTableContainer
    config={config}
    csvImport={importOptions}
    dataSource={useItems()}
    editModel="direct"
  />
);

/** With direct editing there is no edit session: rows are saved at once. */
export const DirectEditing = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <DirectEditingTable />
    </div>
  </LocalDataSourceProvider>
);

const previewImport: TableEditorImportOptions = {
  dialogTitle: "Import items",
  preview: true,
};

const PreviewTable = () => (
  <EditableTableContainer
    config={config}
    csvImport={previewImport}
    csvTemplate={template}
    dataSource={useItems()}
    showInlineAddRow
  />
);

/**
 * `preview`: the rows of the file are shown in a table, where they can be
 * edited or deleted, before they are imported.
 */
export const PreviewBeforeImport = () => (
  <LocalDataSourceProvider>
    <div style={EXAMPLE_STYLE}>
      <PreviewTable />
    </div>
  </LocalDataSourceProvider>
);
