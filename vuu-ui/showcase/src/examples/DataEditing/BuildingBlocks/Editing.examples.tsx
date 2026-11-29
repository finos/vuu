import {
  Button,
  StackLayout,
  Switch,
  Tab,
  TabBar,
  TabList,
  TabPanel,
  Tabs,
  TabTrigger,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import {
  ContextMenuItemDescriptor,
  ContextMenuProvider,
  MenuActionHandler,
  MenuBuilder,
} from "@vuu-ui/vuu-context-menu";
import {
  getSchema,
  LocalDataSourceProvider,
  SimulTableName,
  TestTableName,
} from "@vuu-ui/vuu-data-test";
import { NotificationsProvider } from "@vuu-ui/vuu-notifications";
import type { VuuRowDataItemType, VuuTable } from "@vuu-ui/vuu-protocol-types";
import {
  BulkEditPanel,
  InputCell,
  Table,
  type TableProps,
} from "@vuu-ui/vuu-table";
import {
  CsvUpload,
  type CsvUploadPreviewResult,
  DataUploadPreview,
  DataSourceStats,
  InlineAddRow,
  TableFooter,
  TableFooterTray,
} from "@vuu-ui/vuu-table-extras";
import {
  DataEditingProvider,
  EditButtons,
  type EditMode,
  UNDO_CELL_RENDERER,
  useCanUndo,
  useEditableTable,
} from "@vuu-ui/vuu-data-editing";
import {
  ColumnDescriptor,
  DataRow,
  DataValueTypeDescriptor,
  TableCellEditHandler,
  TableCellRendererProps,
  TableConfig,
  TableContextMenuDef,
  TableContextMenuOptions,
  TableMenuLocation,
} from "@vuu-ui/vuu-table-types";
import { ModalProvider, useModal, useData } from "@vuu-ui/core";
import {
  DataSourceProvider,
  EventEmitter,
  registerComponent,
  toColumnName,
} from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  HTMLAttributes,
  ReactElement,
  SyntheticEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SimulTable } from "../../Table/SimulTableTemplate";
import type { CopyOption, DataSource, TableSchema } from "@vuu-ui/vuu-data-types";
import { ColumnFilter } from "@vuu-ui/vuu-filters";
import { Toolbar } from "../../Table/Toolbar";
import {
  ColumnFilterChangeHandler,
  ColumnFilterCommitHandler,
} from "@vuu-ui/vuu-filter-types";

const INSTRUMENTS = { module: "SIMUL", table: "instruments" };
const schema = getSchema("instruments");

const InstrumentColumns: ColumnDescriptor[] = [
  { name: "bbg", serverDataType: "string", unique: true, width: 90 },
  { name: "currency", serverDataType: "string", width: 80 },
  { name: "description", serverDataType: "string", width: 150 },
  { name: "exchange", serverDataType: "string", width: 120 },
  { name: "isin", serverDataType: "string", unique: true, width: 100 },
  { name: "lotSize", serverDataType: "int", width: 80 },
  { name: "ric", serverDataType: "string", width: 75 },
  { name: "vuuCreatedTimestamp", serverDataType: "epochtimestamp", width: 160 },
  { name: "vuuUpdatedTimestamp", serverDataType: "epochtimestamp", width: 160 },
  { name: "vuuMsg", serverDataType: "string", width: 120 },
];

let _viewportId = 1;

const UNDO_DELETE_COLUMN: ColumnDescriptor = {
  name: "undo",
  source: "client",
  width: 80,
  type: {
    name: "string",
    renderer: {
      name: UNDO_CELL_RENDERER,
    },
  }
};

const editToolbarStyle = {
  alignItems: "center",
  background: "var(--salt-container-secondary-background)",
  flex: "0 0 32px",
  gap: 12,
  padding: "0 var(--salt-spacing-100)",
};

const EditTableTemplate = ({
  editableType,
  filterColumn,
  showClickToEdit = false,
  showInlineAddRow = false,
  testId = "",
  vuuTable,
  ...htmlAttributes
}: Omit<
  HTMLAttributes<HTMLDivElement>,
  "onDragStart" | "onDrop" | "onSelect"
> & {
  editableType?: DataValueTypeDescriptor;
  filterColumn?: string;
  /** Show a switch between the table's clickAction focus and edit. */
  showClickToEdit?: boolean;
  showInlineAddRow?: boolean;
  testId?: string;
  vuuTable: VuuTable;
}) => {
  const [editMode, setEditMode] = useState<EditMode>("view");
  const [clickToEdit, setClickToEdit] = useState(false);
  const [filterValue, setFilterValue] = useState("");
  const [keyFilterValue, setKeyFilterValue] = useState("");
  const { VuuDataSource } = useData();

  const columns = useMemo(() => schema.columns.map(toColumnName), []);

  const onToggleEditMode = useCallback(
    async (e: SyntheticEvent<HTMLButtonElement>) => {
      const toggleButton = e.target as HTMLButtonElement;
      const editMode = toggleButton.value as EditMode;
      setEditMode(editMode);
    },
    [],
  );

  const sourceTableDataSource = useMemo(
    () =>
      new VuuDataSource({
        columns,
        sessionTableMessageColumn: "vuuMsg",
        table: schema.table,
        viewport: `vp-${_viewportId++}`,
      }),
    [VuuDataSource, columns],
  );

  const exitEditMode = useCallback(() => {
    setEditMode("view");
  }, []);

  const {
    canCancel,
    canSave,
    dataSource,
    editSession,
    isEditSessionReady,
    onCancel,
    onSave,
    rowClassNameGenerators,
    sourceDataSource,
  } = useEditableTable({
    dataSource: sourceTableDataSource,
    isEditMode: editMode === "edit",
    onCancel: exitEditMode,
    onSave: exitEditMode,
  });

  const handleColumnFilterCommit = useCallback<ColumnFilterCommitHandler>(
    (column, op, value) => {
      if (column.name === "bbg") {
        sourceDataSource.setFilter?.({
          column: column.name,
          op: "starts",
          value,
        });
        setKeyFilterValue(`${value}`);
      } else if (
        op !== "between" &&
        op !== "between-inclusive" &&
        op !== "in"
      ) {
        sourceDataSource.setFilter?.({
          column: column.name,
          op,
          value,
        });
        setFilterValue(`${value}`);
      }
    },
    [sourceDataSource],
  );

  const handleColumnFilterChange = useCallback<ColumnFilterChangeHandler>(
    (value, column, op) => {
      console.log(`${value} ${column.name} ${op}`);
      if (column.name === "bbg") {
        setKeyFilterValue(`${value}`);
      } else {
        setFilterValue(`${value}`);
      }
    },
    [],
  );
  const config = useMemo<TableConfig>(
    () => {

      return {
        columns:
          !isEditSessionReady
            ? InstrumentColumns
            : InstrumentColumns.map((col) =>
              col.name === "lotSize"
                ? {
                  ...col,
                  editable: true,
                  type: editableType,
                }
                : col.name === "currency"
                  ? {
                    ...col,
                    editable: true,
                    type: {
                      name: "string",
                      renderer: {
                        name: "dropdown-cell",
                        values: [
                          "CAD",
                          "EUR",
                          "GBP",
                          "GBX",
                          "JPY",
                          "SEK",
                          "USD",
                        ],
                      },
                    } as DataValueTypeDescriptor,
                  }
                  : col.name === "isin"
                    ? {
                      ...col,
                      editable: { insert: true, update: false },
                    }
                    : col.name === "vuuCreatedTimestamp" ||
                      col.name === "vuuUpdatedTimestamp" ||
                      col.name === "vuuMsg"
                      ? col
                      : { ...col, editable: true },
            ).concat({
              hidden: showInlineAddRow,
              name: "vuuAction",
            } as ColumnDescriptor),
        columnDefaultWidth: 150,
        rowClassNameGenerators,
        rowSeparators: true,
        zebraStripes: true,
      };
    },
    [
      isEditSessionReady,
      editableType,
      rowClassNameGenerators,
      showInlineAddRow,
    ],
  );

  return (
    <div
      data-testid={`edit-table${testId}`}
      style={{
        display: "flex",
        flexDirection: "column",
        height: 285,
      }}
    >
      <Toolbar style={editToolbarStyle}>
        <ToggleButtonGroup onChange={onToggleEditMode} value={editMode}>
          <ToggleButton data-testid={`toggle-view${testId}`} value="view">
            View
          </ToggleButton>
          <ToggleButton data-testid={`toggle-edit${testId}`} value="edit">
            Edit
          </ToggleButton>
        </ToggleButtonGroup>
        <ColumnFilter
          TypeaheadProps={{ minCharacterCountToTriggerSuggestions: 0 }}
          column={{ name: "bbg", serverDataType: "string" }}
          onColumnFilterChange={handleColumnFilterChange}
          onCommit={handleColumnFilterCommit}
          table={schema.table}
          value={keyFilterValue}
        />
        {filterColumn ? (
          <DataSourceProvider dataSource={sourceDataSource}>
            <ColumnFilter
              TypeaheadProps={{ minCharacterCountToTriggerSuggestions: 0 }}
              column={{ name: "currency", serverDataType: "string" }}
              onColumnFilterChange={handleColumnFilterChange}
              onCommit={handleColumnFilterCommit}
              table={schema.table}
              value={filterValue}
            />
          </DataSourceProvider>
        ) : null}
        {showClickToEdit ? (
          <Switch
            checked={clickToEdit}
            label="Click to edit"
            onChange={(e) => setClickToEdit(e.target.checked)}
          />
        ) : null}
      </Toolbar>
      <div style={{ flex: "1 1 auto" }}>
        <DataEditingProvider editSession={editSession}>
          <Table
            {...htmlAttributes}
            config={config}
            data-viewport={dataSource.viewport}
            data-testid={`table${testId}`}
            dataSource={dataSource}
            customHeader={
              editMode === "edit" && showInlineAddRow ? InlineAddRow : undefined
            }
            editOptions={{ clickAction: clickToEdit ? "edit" : "focus" }}
            renderBufferSize={10}
            selectionModel="none"
          />
        </DataEditingProvider>
      </div>
      <TableFooter>
        {!isEditSessionReady ? (
          <DataSourceStats dataSource={sourceDataSource} />
        ) : (
          <TableFooterTray position="center">
            <EditButtons
              canCancel={canCancel}
              canSave={canSave}
              editSession={editSession}
              onCancel={onCancel}
              onSave={onSave}
            />
          </TableFooterTray>
        )}
      </TableFooter>
    </div>
  );
};

/** tags=data-consumer */
export const EditableInstruments = () => {
  return (
    <>
      <EditTableTemplate showClickToEdit testId="-1" vuuTable={INSTRUMENTS} />
    </>
  );
};

/** tags=data-consumer */
export const EditableInstrumentsWithInlineAddRow = () => (
  <EditTableTemplate
    showInlineAddRow
    testId="-inline-add-row"
    vuuTable={INSTRUMENTS}
  />
);

const EditableInstrumentsTemplate = ({
  allowCellBlockEditing,
  allowCellBlockSelection,
  copyOption,
  height = 320,
  navigationStyle,
  showInlineAddRow = false,
}: {
  allowCellBlockEditing?: boolean;
  allowCellBlockSelection?: boolean;
  copyOption?: CopyOption;
  height?: number;
  navigationStyle?: TableProps["navigationStyle"];
  showInlineAddRow?: boolean;
}) => {
  const [editMode, setEditMode] = useState<EditMode>("view");
  const { VuuDataSource } = useData();

  const columns = useMemo(() => schema.columns.map(toColumnName), []);

  const sourceTableDataSource = useMemo(
    () =>
      new VuuDataSource({
        columns,
        table: schema.table,
        viewport: `vp-${_viewportId++}`,
      }),
    [VuuDataSource, columns],
  );

  const exitEditMode = useCallback(() => setEditMode("view"), []);

  const {
    canCancel,
    canSave,
    dataSource,
    editSession,
    hasSelection,
    isEditSessionReady,
    onCancel,
    onDelete,
    onSave,
    rowClassNameGenerators,
    sourceDataSource,
  } = useEditableTable({
    dataSource: sourceTableDataSource,
    copyOption,
    deleteMode: "soft",
    isEditMode: editMode === "edit",
    onCancel: exitEditMode,
    onSave: exitEditMode,
  });

  const canUndo = useCanUndo(editSession);

  const onToggleEditMode = useCallback(
    (e: SyntheticEvent<HTMLButtonElement>) => {
      setEditMode((e.target as HTMLButtonElement).value as EditMode);
    },
    [],
  );

  const isRowSelectable = useCallback(
    (dataRow: DataRow) => dataRow.vuuAction !== "deleteRow",
    [],
  );

  const config = useMemo<TableConfig>(
    () => {

      return {
        columns:
          !isEditSessionReady
            ? InstrumentColumns
            : InstrumentColumns.map((col) =>
              col.name === "isin" ||
                col.name === "vuuCreatedTimestamp" ||
                col.name === "vuuUpdatedTimestamp" ||
                col.name === "vuuMsg"
                ? col
                : col.name === "ric"
                  ? // the key: entered for a new row, never changed
                    { ...col, editable: { insert: true, update: false } }
                  : { ...col, editable: true },
            ).concat(
              {
                name: "vuuAction",
                hidden: true,
              },
              UNDO_DELETE_COLUMN),

        columnDefaultWidth: 150,
        rowClassNameGenerators: isEditSessionReady
          ? rowClassNameGenerators
          : undefined,
        rowSeparators: true,
        zebraStripes: true,
      };
    },
    [isEditSessionReady, rowClassNameGenerators],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height }}>
      <Toolbar style={editToolbarStyle}>
        <ToggleButtonGroup onChange={onToggleEditMode} value={editMode}>
          <ToggleButton value="view">View</ToggleButton>
          <ToggleButton value="edit">Edit</ToggleButton>
        </ToggleButtonGroup>
        {allowCellBlockEditing && isEditSessionReady ? (
          <Button
            disabled={!canUndo}
            onClick={() => editSession.undoLastChange()}
          >
            Undo
          </Button>
        ) : null}
      </Toolbar>
      <div style={{ flex: "1 1 auto" }}>
        <DataEditingProvider editSession={editSession}>
          <Table
            allowCellBlockEditing={allowCellBlockEditing}
            allowCellBlockSelection={allowCellBlockSelection}
            config={config}
            data-viewport={dataSource.viewport}
            dataSource={dataSource}
            customHeader={
              isEditSessionReady && showInlineAddRow ? InlineAddRow : undefined
            }
            renderBufferSize={10}
            isRowSelectable={isEditSessionReady ? isRowSelectable : undefined}
            navigationStyle={navigationStyle}
            selectionModel={editMode === "edit" ? "checkbox" : "none"}
          />
        </DataEditingProvider>
      </div>
      <TableFooter>
        {!isEditSessionReady ? (
          <DataSourceStats dataSource={sourceDataSource} />
        ) : (
          <TableFooterTray position="center">
            <EditButtons
              canCancel={canCancel}
              canSave={canSave}
              editSession={editSession}
              hasSelection={hasSelection}
              onCancel={onCancel}
              onDelete={onDelete}
              onSave={onSave}
              saveLabel="Submit"
            />
          </TableFooterTray>
        )}
      </TableFooter>
    </div>
  );
};

/** tags=data-consumer */
export const EditableInstrumentsInlineEdit = ({
  navigationStyle,
}: Pick<TableProps, "navigationStyle">) => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate
        copyOption="All"
        navigationStyle={navigationStyle}
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/**
 * Select a block of cells by dragging, or with Shift and the arrow keys. In
 * Edit mode, Ctrl+click, Ctrl+drag or Ctrl+Enter (Cmd on a Mac) adds cells to
 * the selection. Press Enter to select the text of every editable cell
 * selected, then type: they all show the value as it is typed. Enter sets it,
 * as one change, and Escape discards it. Undo, or Ctrl+Z (Cmd+Z on a Mac),
 * reverts the latest change.
 *
 * A selection that starts from an editable cell keeps to its column. One that
 * starts from a read-only cell, such as ric or isin, can be copied, not
 * edited.
 *
 * tags=data-consumer
 */
export const EditableInstrumentsCellBlockEditing = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate
        allowCellBlockEditing
        copyOption="All"
        height={640}
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/**
 * Cells can be selected as a block, to be copied, but not edited as a block.
 * tags=data-consumer
 */
export const EditableInstrumentsCellBlockSelection = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate allowCellBlockSelection copyOption="All" />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/** tags=data-consumer */
export const EditableInstrumentsAddEditDelete = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate copyOption="All" showInlineAddRow />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const UseEditableTableSessionReadinessTemplate = ({
  delaySubscription,
}: {
  delaySubscription: boolean;
}) => {
  const [editMode, setEditMode] = useState<EditMode>("view");
  const [canReleaseSubscription, setCanReleaseSubscription] = useState(false);
  const [dirtyAtCancel, setDirtyAtCancel] = useState<boolean>();
  const releaseSubscriptionRef = useRef<() => void>(undefined);
  const { VuuDataSource } = useData();
  const columns = useMemo(() => schema.columns.map(toColumnName), []);

  const sourceDataSource = useMemo(() => {
    const dataSource = new VuuDataSource({
      columns,
      table: schema.table,
      viewport: `vp-${_viewportId++}`,
    });
    const createSessionDataSource =
      dataSource.createSessionDataSource?.bind(dataSource);

    if (delaySubscription && createSessionDataSource) {
      dataSource.createSessionDataSource = async (copyOption) => {
        const sessionDataSource = await createSessionDataSource(copyOption);
        if (sessionDataSource) {
          const subscribe = sessionDataSource.subscribe.bind(sessionDataSource);
          sessionDataSource.subscribe = (
            ...args: Parameters<NonNullable<typeof sessionDataSource.subscribe>>
          ) =>
            new Promise<void>((resolve, reject) => {
              releaseSubscriptionRef.current = () => {
                releaseSubscriptionRef.current = undefined;
                setCanReleaseSubscription(false);
                void subscribe(...args).then(resolve, reject);
              };
              setCanReleaseSubscription(true);
            });
        }
        return sessionDataSource;
      };
    }

    return dataSource;
  }, [VuuDataSource, columns, delaySubscription]);

  const { dataSource, editSession, isEditSessionReady, sessionDataSource } =
    useEditableTable({
      dataSource: sourceDataSource,
      isEditMode: editMode === "edit",
      onCancel: () => {
        setDirtyAtCancel(editSession.isDirty);
        setEditMode("view");
      },
      onSave: () => setEditMode("view"),
    });

  const config = useMemo<TableConfig>(
    () => ({
      columns: isEditSessionReady
        ? InstrumentColumns.map((col) =>
            col.name === "lotSize" ? { ...col, editable: true } : col,
          )
        : InstrumentColumns,
    }),
    [isEditSessionReady],
  );

  return (
    <div style={{ height: 320 }}>
      <button type="button" onClick={() => setEditMode("edit")}>
        Start edit session
      </button>
      <button
        type="button"
        disabled={!canReleaseSubscription}
        onClick={() => releaseSubscriptionRef.current?.()}
      >
        Release subscription
      </button>
      <button
        type="button"
        disabled={!sessionDataSource}
        onClick={() => sessionDataSource?.unsubscribe()}
      >
        Disconnect session
      </button>
      <output
        data-dirty={editSession.isDirty}
        data-dirty-at-cancel={dirtyAtCancel}
        data-mode={editMode}
        data-ready={isEditSessionReady}
        data-session={Boolean(sessionDataSource)}
      />
      <DataEditingProvider editSession={editSession}>
        <Table config={config} dataSource={dataSource} />
      </DataEditingProvider>
    </div>
  );
};

export const UseEditableTableSessionReadiness = ({
  delaySubscription = true,
}: {
  delaySubscription?: boolean;
}) => (
  <LocalDataSourceProvider>
    <UseEditableTableSessionReadinessTemplate
      delaySubscription={delaySubscription}
    />
  </LocalDataSourceProvider>
);

const DIVERGENT_VIEW_SCHEMA: TableSchema = {
  columns: [
    { name: "id", serverDataType: "string" },
    { name: "name", serverDataType: "string" },
  ],
  key: "id",
  table: { module: "TEST", table: "items" },
};

const DIVERGENT_EDIT_TABLE: VuuTable = { module: "TEST", table: "itemsEdit" };

const DIVERGENT_EDIT_SCHEMA: TableSchema = {
  columns: [
    { name: "id", serverDataType: "string" },
    { name: "quantity", serverDataType: "int" },
  ],
  key: "id",
  table: DIVERGENT_EDIT_TABLE,
};

const DIVERGENT_EDIT_COLUMNS = DIVERGENT_EDIT_SCHEMA.columns.map(toColumnName);

export const UseEditableTableWithEditColumns = () => {
  const [editMode, setEditMode] = useState<EditMode>("view");

  const sourceDataSource = useMemo(() => {
    const sessionDataSource = Object.assign(new EventEmitter(), {
      columns: DIVERGENT_EDIT_COLUMNS,
      status: "subscribed",
      table: { module: "TEST", table: "session-itemsEdit" },
      tableSchema: DIVERGENT_EDIT_SCHEMA,
      endEditSession: async () => undefined,
    });
    // Simulates a datasource constructed with a session config (e.g.
    // `new VuuDataSource({ ..., session: { columns: DIVERGENT_EDIT_COLUMNS, table: DIVERGENT_EDIT_TABLE } })`) -
    // the override is applied internally, not passed in by the caller.
    return Object.assign(new EventEmitter(), {
      columns: DIVERGENT_VIEW_SCHEMA.columns.map(toColumnName),
      status: "subscribed",
      table: DIVERGENT_VIEW_SCHEMA.table,
      tableSchema: DIVERGENT_VIEW_SCHEMA,
      createSessionDataSource: async () =>
        sessionDataSource as unknown as DataSource,
    }) as unknown as DataSource;
  }, []);

  const { columnsDiverge, editSchema, sessionDataSource } = useEditableTable({
    dataSource: sourceDataSource,
    isEditMode: editMode === "edit",
    onCancel: () => setEditMode("view"),
    onSave: () => setEditMode("view"),
  });

  return (
    <div>
      <button type="button" onClick={() => setEditMode("edit")}>
        Start edit session
      </button>
      <output
        data-diverge={columnsDiverge}
        data-edit-schema={editSchema?.columns.map(toColumnName).join(",") ?? ""}
        data-session={Boolean(sessionDataSource)}
      />
    </div>
  );
};

/** tags=data-consumer */
export const CreateSessionTableInstruments = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate copyOption="All" />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/** tags=data-consumer */
export const InstrumentsAddEditDelete = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableInstrumentsTemplate copyOption="All" showInlineAddRow />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const EditableTestTableTemplate = ({
  allowUpload = false,
  columnTypes,
  insertOnlyColumns,
  optionalColumns,
  tableName,
}: {
  allowUpload?: boolean;
  /**
   * Column types applied in edit mode, keyed by column name. Used to attach
   * client-side validation rules.
   */
  columnTypes?: Readonly<Record<string, DataValueTypeDescriptor>>;
  /** Columns that can be edited when a row is added, but not after. */
  insertOnlyColumns?: readonly string[];
  /**
   * Columns that may be left blank when adding a row. All other columns
   * must have a value before the inline add row will insert the row.
   */
  optionalColumns?: readonly string[];
  tableName: TestTableName;
}) => {
  const [editMode, setEditMode] = useState<EditMode>("view");
  const { closePrompt, showPrompt } = useModal();
  const { VuuDataSource } = useData();
  const tableSchema = getSchema(tableName);
  const columns = useMemo(
    () => tableSchema.columns.map(toColumnName),
    [tableSchema.columns],
  );

  const sourceTableDataSource = useMemo(
    () =>
      new VuuDataSource({
        columns,
        table: tableSchema.table,
        viewport: `vp-${_viewportId++}`,
      }),
    [VuuDataSource, columns, tableSchema.table],
  );

  const exitEditMode = useCallback(() => setEditMode("view"), []);
  const {
    canCancel,
    canSave,
    dataSource,
    editSession,
    hasSelection,
    isEditSessionReady,
    onCancel,
    onDelete,
    onSave,
    rowClassNameGenerators,
    sourceDataSource,
  } = useEditableTable({
    dataSource: sourceTableDataSource,
    copyOption: "All",
    deleteMode: "soft",
    isEditMode: editMode === "edit",
    onCancel: exitEditMode,
    onSave: exitEditMode,
  });

  const onToggleEditMode = useCallback(
    (e: SyntheticEvent<HTMLButtonElement>) => {
      setEditMode((e.target as HTMLButtonElement).value as EditMode);
    },
    [],
  );

  const isRowSelectable = useCallback(
    (dataRow: DataRow) => dataRow.vuuAction !== "deleteRow",
    [],
  );

  const config = useMemo<TableConfig>(
    () => ({
      columns:
        !isEditSessionReady
          ? tableSchema.columns
          :
          tableSchema.columns.map<ColumnDescriptor>((column) => ({
            ...column,
            editable: insertOnlyColumns?.includes(column.name)
              ? { insert: true, update: false }
              : true,
            ...(columnTypes?.[column.name]
              ? { type: columnTypes[column.name] }
              : undefined),
            required: optionalColumns?.includes(column.name)
              ? false
              : column.required,
          })).concat({ hidden: true, name: "vuuAction" }, UNDO_DELETE_COLUMN),
      columnDefaultWidth: 150,
      rowClassNameGenerators,
      rowSeparators: true,
      zebraStripes: true,
    }),
    [
      columnTypes,
      insertOnlyColumns,
      isEditSessionReady,
      optionalColumns,
      rowClassNameGenerators,
      tableSchema.columns,
    ],
  );

  const showUploadPreview = useCallback(
    ({ editSession }: CsvUploadPreviewResult) => {
      showPrompt(
        <DataUploadPreview
          editSession={editSession}
          onClose={closePrompt}
          tableSchema={tableSchema}
        />,
        {
          disableDismiss: true,
          showCancelButton: false,
          showCloseButton: false,
          showConfirmButton: false,
          title: "Edit uploaded data",
        },
      );
    },
    [closePrompt, showPrompt, tableSchema],
  );

  const showCsvUpload = useCallback(
    (importMode: "direct" | "preview") => {
      showPrompt(
        <CsvUpload
          dataSource={sourceTableDataSource}
          embedded
          importMode={importMode}
          onCancel={closePrompt}
          onClose={importMode === "direct" ? closePrompt : undefined}
          onPreview={showUploadPreview}
        />,
        {
          disableDismiss: true,
          showCancelButton: false,
          showCloseButton: false,
          showConfirmButton: false,
          title: "Upload Data",
        },
      );
    },
    [closePrompt, showPrompt, showUploadPreview, sourceTableDataSource],
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", height: 320 }}>
      <Toolbar style={editToolbarStyle}>
        <ToggleButtonGroup onChange={onToggleEditMode} value={editMode}>
          <ToggleButton value="view">View</ToggleButton>
          <ToggleButton value="edit">Edit</ToggleButton>
        </ToggleButtonGroup>
        {allowUpload ? (
          <Button onClick={() => showCsvUpload("direct")}>
            Upload (direct)
          </Button>
        ) : null}
        {allowUpload ? (
          <Button onClick={() => showCsvUpload("preview")}>
            Upload (preview)
          </Button>
        ) : null}
      </Toolbar>
      <div style={{ flex: "1 1 auto" }}>
        <DataEditingProvider editSession={editSession}>
          <Table
            config={config}
            data-viewport={dataSource.viewport}
            dataSource={dataSource}
            customHeader={editMode === "edit" ? InlineAddRow : undefined}
            isRowSelectable={editMode === "edit" ? isRowSelectable : undefined}
            renderBufferSize={10}
            selectionModel={editMode === "edit" ? "checkbox" : "none"}
          />
        </DataEditingProvider>
      </div>
      <TableFooter>
        {!isEditSessionReady ? (
          <DataSourceStats dataSource={sourceDataSource} />
        ) : (
          <TableFooterTray position="center">
            <EditButtons
              canCancel={canCancel}
              canSave={canSave}
              editSession={editSession}
              hasSelection={hasSelection}
              onCancel={onCancel}
              onDelete={onDelete}
              onSave={onSave}
              saveLabel="Submit"
            />
          </TableFooterTray>
        )}
      </TableFooter>
    </div>
  );
};

export const TestTableEmpty = ({
  optionalColumns,
}: {
  optionalColumns?: readonly string[];
} = {}) => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        optionalColumns={optionalColumns}
        tableName="TestEditEmpty"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const OPTIONAL_DESCRIPTION_AND_QUANTITY = ["description", "quantity"] as const;

/**
 * description (string) and quantity (int) may be left blank when adding a
 * row; id, price and externalId are required.
 * @title Test table empty, optional columns
 */
export const TestTableEmptyOptionalColumns = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        optionalColumns={OPTIONAL_DESCRIPTION_AND_QUANTITY}
        tableName="TestEditEmpty"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const OPTIONAL_FINAL_COLUMN = ["externalId"] as const;

/**
 * externalId, the final column, may be left blank when adding a row.
 * @title Test table empty, optional final column
 */
export const TestTableEmptyOptionalFinalColumn = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        optionalColumns={OPTIONAL_FINAL_COLUMN}
        tableName="TestEditEmpty"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const FINAL_DROPDOWN_COLUMN_TYPES: Readonly<
  Record<string, DataValueTypeDescriptor>
> = {
  externalId: {
    name: "number",
    renderer: { name: "dropdown-cell", values: ["1001", "1002", "1003"] },
  },
};

/**
 * externalId, the final column, is chosen from a list.
 * @title Test table empty, final dropdown
 */
export const TestTableEmptyFinalDropdown = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        columnTypes={FINAL_DROPDOWN_COLUMN_TYPES}
        tableName="TestEditEmpty"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const INSERT_ONLY_ID = ["id"] as const;

/**
 * id can be edited when a row is added, and on rows added in this edit
 * session, but not on saved rows.
 * @title Test table empty, insert-only id
 */
export const TestTableEmptyInsertOnlyId = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        insertOnlyColumns={INSERT_ONLY_ID}
        tableName="TestEditEmpty"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

export const TestTableEmptyWithUpload = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <ModalProvider>
        <EditableTestTableTemplate allowUpload tableName="TestEditEmpty" />
      </ModalProvider>
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/** @title Test table five rows */
export const TestTableFIveRows = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate tableName="TestEdit" />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const CLIENT_VALIDATION_COLUMN_TYPES: Readonly<
  Record<string, DataValueTypeDescriptor>
> = {
  id: {
    name: "string",
    rules: [{ name: "vuu-case", value: "upper" }],
  },
  description: {
    name: "string",
    rules: [
      {
        name: "vuu-pattern",
        value: "^.{0,12}$",
        message: "description must be at most 12 characters",
      },
    ],
  },
  quantity: {
    name: "number",
    rules: [
      {
        name: "vuu-pattern",
        phase: "change",
        value: "^[0-9]*$",
        message: "quantity must contain digits only",
      },
    ],
  },
};

const OPTIONAL_DESCRIPTION = ["description"] as const;

/**
 * Client-side validation rules: id must be uppercase and description at most
 * 12 characters (checked on commit); quantity must contain digits only
 * (checked on every keystroke). description is optional when adding a row.
 * @title Test table five rows, client validation
 */
export const TestTableFiveRowsClientValidation = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        columnTypes={CLIENT_VALIDATION_COLUMN_TYPES}
        optionalColumns={OPTIONAL_DESCRIPTION}
        tableName="TestEdit"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

const OPTIONAL_QUANTITY = ["quantity"] as const;

/**
 * Server-side validation rules, applied by the local simulator to cell edits
 * and added rows: quantity must be between 1 and 1000, price must be greater
 * than zero. quantity is optional when adding a row.
 * @title Test table five rows, server validation
 */
export const TestTableFiveRowsServerValidation = () => (
  <LocalDataSourceProvider>
    <NotificationsProvider>
      <EditableTestTableTemplate
        optionalColumns={OPTIONAL_QUANTITY}
        tableName="TestEditValidation"
      />
    </NotificationsProvider>
  </LocalDataSourceProvider>
);

/** tags=data-consumer */
export const TwoEditableInstruments = () => {
  return (
    <>
      <EditTableTemplate testId="-1" vuuTable={INSTRUMENTS} />
      <EditTableTemplate testId="-2" vuuTable={INSTRUMENTS} />
    </>
  );
};

const CustomCell = ({
  className: classNameProp,
  column,
  dataRow,
  onEdit,
}: TableCellRendererProps) => {
  const classBase = "CustomCell";
  const [directionOfChange, setDirectionOfChange] = useState<
    "up" | "down" | ""
  >("");
  const { name, valueFormatter } = column;
  const value = valueFormatter(dataRow[name]);

  const handleEdit = useCallback<TableCellEditHandler>(
    (editState, editPhase) => {
      if (editPhase === "commit") {
        const { previousValue, value } = editState;
        console.log(
          `committed from ${previousValue} (${typeof previousValue}) to ${value} (${typeof value})`,
        );

        if (typeof previousValue === "number" && typeof value === "number") {
          const direction =
            value > previousValue ? "up" : value < previousValue ? "down" : "";
          console.log(`direction = ${direction}`);
          setDirectionOfChange(direction);
        }
      }

      return onEdit?.(editState, editPhase);
    },
    [onEdit],
  );

  return (
    <div
      className={cx(classBase, classNameProp, {
        [`${classBase}-up`]: directionOfChange === "up",
        [`${classBase}-down`]: directionOfChange === "down",
      })}
      style={{
        alignItems: "center",
        display: "flex",
        height: "100%",
        width: "100%",
      }}
    >
      {column.editable ? (
        <InputCell column={column} dataRow={dataRow} onEdit={handleEdit} />
      ) : (
        <span>{value}</span>
      )}
    </div>
  );
};

registerComponent("example.color-coded-editor", CustomCell, "cell-renderer");

export const EditableInstrumentsCustomCellRenderer = () => {
  const editableType = useMemo<DataValueTypeDescriptor>(
    () => ({
      name: "number",
      renderer: { name: "example.color-coded-editor" },
    }),
    [],
  );

  return (
    <LocalDataSourceProvider>
      <NotificationsProvider>
        <style>{`
        .CustomCell-up {
          --vuuTableInputCell-edited-color: green;
        }
        .CustomCell-down {
          --vuuTableInputCell-edited-color: red;
        }
      
      `}</style>
        <EditTableTemplate editableType={editableType} vuuTable={INSTRUMENTS} />
        <EditTableTemplate vuuTable={INSTRUMENTS} />
      </NotificationsProvider>
    </LocalDataSourceProvider>
  );
};

const useEditContextMenu = ({
  editSelectedRow,
  editSelectedRows,
  insertRows,
}: {
  editSelectedRow: () => void;
  editSelectedRows: () => void;
  insertRows: () => void;
}): TableContextMenuDef => {
  const menuBuilder: MenuBuilder<TableMenuLocation, TableContextMenuOptions> =
    useCallback((_location, options) => {
      const menuOptions: ContextMenuItemDescriptor[] = [];
      if (options.selectedRows.length === 1) {
        menuOptions.push({
          id: "edit-row",
          label: "Edit row (local)",
          options,
        });
      } else if (options.selectedRows.length > 1) {
        menuOptions.push({
          id: "edit-rows",
          label: "Edit rows (local)",
          options,
        });
      }
      menuOptions.push({
        id: "insert-rows",
        label: "Insert rows (local)",
        options,
      });

      return menuOptions;
    }, []);

  const menuActionHandler = useCallback<
    MenuActionHandler<string, TableContextMenuOptions>
  >(
    (menuItemId, options) => {
      if (options) {
        switch (menuItemId) {
          case "edit-row": {
            editSelectedRow();
            return true;
          }
          case "edit-rows": {
            editSelectedRows();
            return true;
          }
          case "insert-rows": {
            insertRows();
            return true;
          }

          default:
            return false;
        }
      } else {
        return false;
      }
    },
    [editSelectedRow, editSelectedRows, insertRows],
  );

  return {
    menuBuilder,
    menuActionHandler,
  };
};

const BulkEditTableTemplate = ({
  vuuTable = INSTRUMENTS,
}: {
  vuuTable?: VuuTable;
}) => {
  const { closeDialog, showDialog } = useModal();
  const { VuuDataSource } = useData();

  const [editState, setEditState] = useState<{
    editing: boolean;
    dialog?: ReactElement;
    copyOption: CopyOption;
  }>({ editing: false, copyOption: "Selected" });

  const sourceTableDataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource],
  );

  const clearEditState = useCallback(() => {
    closeDialog();
    setEditState({ editing: false, copyOption: "Selected" });
  }, [closeDialog]);

  const exitEditMode = useCallback(() => clearEditState(), [clearEditState]);

  const {
    editSession,
    onCancel,
    onSave,
    rowClassNameGenerators,
    sessionDataSource,
    sourceDataSource,
  } =
    useEditableTable({
      dataSource: sourceTableDataSource,
      copyOption: editState.copyOption,
      isEditMode: editState.editing,
      onCancel: exitEditMode,
      onSave: exitEditMode,
    });

  const editSelectedRow = useCallback(() => {
    console.log("edit selected row");
  }, []);

  const editSelectedRows = useCallback(async () => {
    setEditState({ editing: true, copyOption: "Selected" });
  }, []);

  const insertRows = useCallback(async () => {
    setEditState({ editing: true, copyOption: "Empty" });
  }, []);

  const handleSave = useCallback(() => {
    onSave();
  }, [onSave]);

  useEffect(() => {
    if (sessionDataSource) {
      showDialog(
        <DataEditingProvider editSession={editSession}>
          <BulkEditPanel
            parentDs={sourceDataSource}
            rowClassNameGenerators={rowClassNameGenerators}
            sessionDs={sessionDataSource}
            showColumnCascadingUpdateEditor
          />
        </DataEditingProvider>,
        "Edit rows",
        [
          <Button key="cancel" onClick={onCancel}>
            Cancel
          </Button>,
          <Button key="save" onClick={handleSave}>
            Save
          </Button>,
        ],
      );
    } else {
      closeDialog();
    }
  }, [
    closeDialog,
    editSession,
    handleSave,
    onCancel,
    rowClassNameGenerators,
    sessionDataSource,
    showDialog,
    sourceDataSource,
  ]);

  const contextMenuProps = useEditContextMenu({
    editSelectedRow,
    editSelectedRows,
    insertRows,
  });

  return (
    <ContextMenuProvider {...contextMenuProps}>
      <SimulTable
        dataSource={sourceDataSource}
        tableName={vuuTable.table as SimulTableName}
      />
    </ContextMenuProvider>
  );
};

/** tags=data-consumer */
export const BulkEditTable = () => {
  return (
    <ModalProvider>
      <BulkEditTableTemplate />
    </ModalProvider>
  );
};

const WithTabbedTablesTemplate = () => (
  <Tabs
    defaultValue="instruments"
    style={{
      border: "solid 1px var(--salt-container-secondary-borderColor)",
      height: 800,
      margin: 10,
      width: 1040,
    }}
  >
    <TabBar>
      <TabList>
        <Tab value="instruments">
          <TabTrigger>Editable Instruments</TabTrigger>
        </Tab>
        <Tab value="instruments-filtered">
          <TabTrigger>Editable Instruments</TabTrigger>
        </Tab>
        <Tab value="instruments-selected">
          <TabTrigger>Editable Instruments (selected only)</TabTrigger>
        </Tab>
      </TabList>
    </TabBar>
    <TabPanel value="instruments">
      <StackLayout gap={0}>
        <EditTableTemplate vuuTable={INSTRUMENTS} />
        <EditTableTemplate vuuTable={INSTRUMENTS} />
      </StackLayout>
    </TabPanel>
    <TabPanel value="instruments-filtered">
      <EditTableTemplate vuuTable={INSTRUMENTS} filterColumn="currency" />
    </TabPanel>
    <TabPanel value="instruments-selected">
      <BulkEditTableTemplate vuuTable={INSTRUMENTS} />
    </TabPanel>
  </Tabs>
);

/** tags=data-consumer */
export const WithTabbedTables = () => {
  return (
    <ModalProvider>
      <WithTabbedTablesTemplate />
    </ModalProvider>
  );
};

const CURRENCY_CODES = ["USD", "GBP", "EUR", "JPY", "HKD"];
const EXCHANGE_CODES = ["XNAS", "XLON", "XNYS", "XHKG", "XPAR"];
const TICKER_SYMBOLS = [
  "AAPL",
  "MSFT",
  "AMZN",
  "GOOGL",
  "META",
  "TSLA",
  "NVDA",
  "NFLX",
  "ORCL",
  "IBM",
  "INTC",
  "AMD",
  "QCOM",
  "TXN",
  "AVGO",
];

const pickRandomValue = <T,>(values: T[]): T =>
  values[Math.floor(Math.random() * values.length)];

const createRandomInstrumentRow = (): Record<string, VuuRowDataItemType> => {
  const ticker = pickRandomValue(TICKER_SYMBOLS);
  const currency = pickRandomValue(CURRENCY_CODES);
  const exchange = pickRandomValue(EXCHANGE_CODES);
  return {
    ric: `${ticker}.${exchange.slice(1, 3)}`,
    bbg: `${ticker} ${currency} Equity`,
    currency,
    description: `${ticker} Inc`,
    exchange,
    isin: `US${Math.random().toString(36).slice(2, 12).toUpperCase()}`,
    lotSize: Math.floor(Math.random() * 1000) + 1,
  };
};

const addRowsSessionTableConfig: TableConfig = {
  columns: schema.columns,
  columnDefaultWidth: 120,
  rowSeparators: true,
  zebraStripes: true,
};

const AddRowPanel = ({
  addRowDataSource,
  editSessionDataSource,
  rowClassNameGenerators,
}: {
  addRowDataSource: DataSource;
  editSessionDataSource: DataSource;
  rowClassNameGenerators?: string[];
}) => {
  const [insertErrorMessage, setInsertErrorMessage] = useState<
    string | undefined
  >();

  const handleInsertRandomRows = useCallback(async () => {
    setInsertErrorMessage(undefined);
    for (let rowIndex = 0; rowIndex < 10; rowIndex++) {
      const rowData = createRandomInstrumentRow();
      const rpcResult = await addRowDataSource.rpcRequest?.({
        type: "RPC_REQUEST",
        rpcName: "addRow",
        params: {
          rowData,
        } as unknown as Record<string, VuuRowDataItemType>,
      });
      if (rpcResult?.type === "ERROR_RESULT") {
        setInsertErrorMessage(rpcResult.errorMessage);
        break;
      }
    }
  }, [addRowDataSource]);

  return (
    <div
      style={{
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: "var(--salt-spacing-100)",
        height: "100%",
        minHeight: 0,
        overflow: "auto",
        padding: "var(--salt-spacing-200)",
        width: "100%",
      }}
    >
      <div style={{ flex: "0 0 340px", minHeight: 0, overflow: "hidden" }}>
        <Table
          config={{
            ...addRowsSessionTableConfig,
            rowClassNameGenerators,
          }}
          dataSource={editSessionDataSource}
          renderBufferSize={5}
          style={{ height: "100%", width: "100%" }}
        />
      </div>
      {insertErrorMessage && (
        <div style={{ color: "var(--salt-status-error-foreground-informative)" }}>
          {insertErrorMessage}
        </div>
      )}
      <div
        style={{
          display: "flex",
          flex: "0 0 auto",
          gap: "var(--salt-spacing-100)",
        }}
      >
        <Button
          appearance="solid"
          sentiment="accented"
          onClick={handleInsertRandomRows}
        >
          Insert 10 Random Rows
        </Button>
      </div>
    </div>
  );
};

const AddRowTableTemplate = () => {
  const { VuuDataSource } = useData();

  const instrumentsDataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: schema.columns.map(toColumnName),
        table: INSTRUMENTS,
      }),
    [VuuDataSource],
  );

  const keepEditSessionOpen = useCallback(() => {
    // Add Rows example keeps an active empty-session-table for inline usage.
  }, []);

  const {
    dataSource: addRowDataSource,
    rowClassNameGenerators,
    sessionDataSource: editSessionDataSource,
  } = useEditableTable({
    dataSource: instrumentsDataSource,
    copyOption: "Empty",
    isEditMode: true,
    onCancel: keepEditSessionOpen,
    onSave: keepEditSessionOpen,
  });

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        minHeight: 560,
        width: 1100,
      }}
    >
      <div style={{ flex: "1 1 auto", minHeight: 0 }}>
        {editSessionDataSource ? (
          <AddRowPanel
            addRowDataSource={addRowDataSource}
            editSessionDataSource={editSessionDataSource}
            rowClassNameGenerators={rowClassNameGenerators}
          />
        ) : (
          <div
            style={{
              alignItems: "center",
              border: "1px solid var(--salt-container-secondary-borderColor)",
              display: "flex",
              height: "100%",
              justifyContent: "center",
            }}
          >
            Preparing add rows session...
          </div>
        )}
      </div>
    </div>
  );
};

/** tags=data-consumer */
export const AddRowsToSessionTable = () => {
  return (
    <ModalProvider>
      <LocalDataSourceProvider>
        <NotificationsProvider>
          <AddRowTableTemplate />
        </NotificationsProvider>
      </LocalDataSourceProvider>
    </ModalProvider>
  );
};
