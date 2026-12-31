import {
  Button,
  FormField,
  FormFieldLabel,
  Input,
  StackLayout,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import {
  type ConfirmSubmitContext,
  DataEditingModeProvider,
  type EditFormValidator,
  EditModeToggle,
  useConfirmDiscard,
} from "@vuu-ui/vuu-data-editing";
import { LocalDataSourceProvider } from "@vuu-ui/vuu-data-test";
import { FilterProvider } from "@vuu-ui/vuu-filters";
import {
  ConfirmSubmitPrompt,
  EditableTableContainer,
  type EditableTableContainerProps,
  type EditableTableEditStrategy,
  EditableTableFooter,
  type EditableTableMode,
  TableEditorModeToggle,
  EditableTable,
  EditableTableToolbar,
  usePromptRequest,
  useTableEditor,
} from "@vuu-ui/vuu-table-extras";
import { ModalProvider } from "@vuu-ui/vuu-ui-controls";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/core";
import { DataSourceProvider } from "@vuu-ui/vuu-utils";
import {
  type ChangeEvent,
  type SyntheticEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CURRENCIES,
  INSTRUMENTS,
  instrumentColumnNames,
  instrumentColumns,
  instrumentsTableConfig,
} from "./instruments";
import "./AssociatedLabelCell";
import { EditableTableWithFilters } from "./EditableTableWithFilters";

/**
 * Edit options live on the column descriptors: `editable` narrows what the
 * server schema allows, `editor` says how a value is edited. They apply in
 * the table and in generated forms alike.
 */
const withColumnEditOptions = (
  options: Record<string, Pick<ColumnDescriptor, "editable" | "editor">>,
  defaultEditable?: boolean,
): TableConfig => ({
  ...instrumentsTableConfig,
  columns: instrumentColumns.map((column) => ({
    ...column,
    ...(defaultEditable === undefined
      ? undefined
      : { editable: defaultEditable }),
    ...options[column.name],
  })),
});

// ric is the key: it can be set on a new row, but not changed.
const keyColumnConfig = withColumnEditOptions({
  ric: { editable: { insert: true, update: false } },
});

const readOnlyRicConfig = withColumnEditOptions({ ric: { editable: false } });

const customEditorsConfig = withColumnEditOptions(
  {
    currency: {
      editable: true,
      editor: { name: "dropdown-cell", values: CURRENCIES },
    },
    description: { editable: true },
    lotSize: { editable: true },
  },
  false,
);

const directEditConfig = withColumnEditOptions(
  { description: { editable: true }, lotSize: { editable: true } },
  false,
);

const validateInstrument: EditFormValidator = ({ lotSize }) =>
  typeof lotSize === "number" && lotSize <= 0
    ? { lotSize: "Lot size must be greater than zero" }
    : undefined;

const useInstrumentsDataSource = () => {
  const { VuuDataSource } = useData();
  return useMemo(
    () =>
      new VuuDataSource({
        columns: instrumentColumnNames,
        table: INSTRUMENTS,
      }),
    [VuuDataSource],
  );
};

const ViewEditToggleTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={readOnlyRicConfig}
        dataSource={dataSource}
      />
    </div>
  );
};

/**
 * Pattern 1. Toggle between View and Edit. Edits are staged in a session
 * table and only applied on Save.
 */
export const ViewEditToggle = () => (
  <LocalDataSourceProvider>
    <ViewEditToggleTemplate />
  </LocalDataSourceProvider>
);

const ExternalModeToggleTemplate = ({
  editStrategy = "inline",
}: {
  editStrategy?: EditableTableEditStrategy;
}) => {
  const dataSource = useInstrumentsDataSource();
  const confirmDiscard = useConfirmDiscard();
  return (
    <DataEditingModeProvider>
      <StackLayout gap={1} style={{ height: 440, width: 1000 }}>
        <StackLayout align="center" direction="row" gap={2}>
          <Text styleAs="h3">Instruments</Text>
          <EditModeToggle testId="-page" />
        </StackLayout>
        {editStrategy === "form" ? (
          <EditableTableContainer
            config={readOnlyRicConfig}
            confirmCancel={confirmDiscard}
            dataSource={dataSource}
            editStrategy="form"
          />
        ) : (
          <EditableTableContainer
            confirmCancel={confirmDiscard}
            dataSource={dataSource}
          >
            <EditableTable config={readOnlyRicConfig} />
            <EditableTableFooter />
          </EditableTableContainer>
        )}
      </StackLayout>
    </DataEditingModeProvider>
  );
};

/**
 * Pattern 1b. The View/Edit toggle is in the page header, outside the table.
 * `DataEditingModeProvider` holds the editing mode, so an `EditModeToggle`
 * anywhere inside it controls the `EditableTableContainer`, with the same
 * behaviour as the table's own toggle: switching to View asks before discarding
 * unsaved changes.
 */
export const ExternalModeToggle = ({
  editStrategy,
}: {
  editStrategy?: EditableTableEditStrategy;
}) => (
  <LocalDataSourceProvider>
    <ModalProvider>
      <ExternalModeToggleTemplate editStrategy={editStrategy} />
    </ModalProvider>
  </LocalDataSourceProvider>
);

const InsertUpdateDeleteTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1000 }}>
      <EditableTableContainer
        allowDelete
        config={keyColumnConfig}
        copyOption="All"
        dataSource={dataSource}
        showInlineAddRow
        undoColumn
      />
    </div>
  );
};

/**
 * Pattern 2. Insert (inline add row), update, and soft delete with undo.
 */
export const InsertUpdateDelete = () => (
  <LocalDataSourceProvider>
    <InsertUpdateDeleteTemplate />
  </LocalDataSourceProvider>
);

const CustomEditorsTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={customEditorsConfig}
        dataSource={dataSource}
      />
    </div>
  );
};

/**
 * Pattern 3. Per-column editors. Only the columns marked `editable` can be
 * edited; currency uses a dropdown `editor`.
 */
export const CustomEditors = () => (
  <LocalDataSourceProvider>
    <CustomEditorsTemplate />
  </LocalDataSourceProvider>
);

// currency lists its values like a dropdown and takes only those, exchange any text
const typeaheadEditorsConfig = withColumnEditOptions(
  {
    currency: {
      editable: true,
      editor: { name: "typeahead", minCharacterCountToTriggerSuggestions: 0 },
    },
    description: { editable: true },
    exchange: {
      editable: true,
      editor: { name: "typeahead", allowFreeText: true },
    },
  },
  false,
);

const TypeaheadEditorsTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={typeaheadEditorsConfig}
        dataSource={dataSource}
      />
    </div>
  );
};

/**
 * Pattern 3b. Typeahead editors. As text is typed in currency or exchange,
 * values already in the column are suggested. Currency lists its values as
 * soon as it is edited, like a dropdown, and commits only one of them;
 * exchange, with allowFreeText, commits any text.
 */
export const TypeaheadEditors = () => (
  <LocalDataSourceProvider>
    <TypeaheadEditorsTemplate />
  </LocalDataSourceProvider>
);

const DirectEditTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={directEditConfig}
        dataSource={dataSource}
        editModel="direct"
      />
    </div>
  );
};

/**
 * Pattern 4. Direct edit. Each committed cell edit is sent straight to the
 * source table; there is no session table and no Save/Cancel. Use when the
 * service supports editCell on the source table and edits are independent.
 */
export const DirectEdit = () => (
  <LocalDataSourceProvider>
    <DirectEditTemplate />
  </LocalDataSourceProvider>
);

const DirectEditWithModesTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={directEditConfig}
        dataSource={dataSource}
        defaultMode="view"
        editModel="direct"
        showEditModeToggle
      />
    </div>
  );
};

/**
 * Pattern 4b. Direct edit with View/Edit modes. Cells are only editable in
 * Edit mode, but each edit is still sent straight to the source table, so
 * switching back to View has nothing to save or discard.
 */
export const DirectEditWithModes = () => (
  <LocalDataSourceProvider>
    <DirectEditWithModesTemplate />
  </LocalDataSourceProvider>
);

const UnsavedChangesTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  const [mode, setMode] = useState<EditableTableMode>("view");
  const confirmDiscard = useConfirmDiscard();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        confirmCancel={confirmDiscard}
        dataSource={dataSource}
        mode={mode}
        onModeChange={setMode}
      >
        <EditableTableToolbar>
          <TableEditorModeToggle />
          <span>Mode: {mode}</span>
        </EditableTableToolbar>
        <EditableTable config={readOnlyRicConfig} />
        <EditableTableFooter />
      </EditableTableContainer>
    </div>
  );
};

/**
 * Pattern 10. Unsaved changes. Cancelling a dirty session asks for
 * confirmation. Edit mode is controlled by the parent. When a save is
 * rejected as stale, Save becomes "Save (force)".
 */
export const UnsavedChanges = () => (
  <LocalDataSourceProvider>
    <ModalProvider>
      <UnsavedChangesTemplate />
    </ModalProvider>
  </LocalDataSourceProvider>
);

const SessionCreateFormTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1100 }}>
      <EditableTableContainer
        config={keyColumnConfig}
        createStrategy="form"
        createTitle="New instrument"
        dataSource={dataSource}
        undoColumn
        validateCreate={validateInstrument}
      />
    </div>
  );
};

/**
 * Pattern 2b. Inline session editing, with a form for new rows. New begins
 * the edit session and opens a generated form; Add puts the row in the
 * session, where it is saved or cancelled with every other change.
 */
export const SessionCreateForm = () => (
  <LocalDataSourceProvider>
    <SessionCreateFormTemplate />
  </LocalDataSourceProvider>
);

const DirectCreateFormTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1100 }}>
      <EditableTableContainer
        config={keyColumnConfig}
        createStrategy="form"
        createTitle="New instrument"
        dataSource={dataSource}
        editModel="direct"
        validateCreate={validateInstrument}
      />
    </div>
  );
};

/**
 * Pattern 4c. Direct cell editing, with a form for new rows. Each cell edit
 * is committed as it is made; Create inserts the new row.
 */
export const DirectCreateForm = () => (
  <LocalDataSourceProvider>
    <DirectCreateFormTemplate />
  </LocalDataSourceProvider>
);

const FormEditingTemplate = ({
  editModel,
}: {
  editModel?: "session" | "direct";
}) => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1100 }}>
      <EditableTableContainer
        config={keyColumnConfig}
        createTitle="New instrument"
        dataSource={dataSource}
        editModel={editModel}
        editStrategy="form"
        formTitle={(row) => `Instrument ${row.ric}`}
        validate={validateInstrument}
      />
    </div>
  );
};

/**
 * Pattern 5b. Form editing, generated. The selected row is shown in a form generated
 * from the schema and the table columns. Edit stages changes in a session,
 * applied on Save.
 */
export const FormEditing = () => (
  <LocalDataSourceProvider>
    <FormEditingTemplate />
  </LocalDataSourceProvider>
);

/**
 * Pattern 5c. Direct form editing. Each field is saved when its value is
 * committed; Done returns the form to read-only.
 */
export const DirectFormEditing = () => (
  <LocalDataSourceProvider>
    <FormEditingTemplate editModel="direct" />
  </LocalDataSourceProvider>
);

const TEST_EDIT = { module: "TEST", table: "TestEdit" } as const;

const testEditConfig: TableConfig = {
  columns: [
    { name: "id", serverDataType: "string", width: 100 },
    { name: "description", serverDataType: "string", width: 160 },
    { name: "quantity", serverDataType: "int", width: 100 },
    { name: "price", serverDataType: "double", width: 100 },
    { name: "enabled", serverDataType: "boolean", width: 100 },
  ],
  rowSeparators: true,
  zebraStripes: true,
};

const SessionBlueprintTemplate = () => {
  const { VuuDataSource } = useData();
  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: testEditConfig.columns.map(({ name }) => name),
        session: {
          columns: ["id", "quantity", "price"],
          sessionTableName: "edit-TestEdit-prices",
        },
        table: TEST_EDIT,
      }),
    [VuuDataSource],
  );
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer dataSource={dataSource}>
        <EditableTableToolbar>
          <TableEditorModeToggle />
        </EditableTableToolbar>
        <EditableTable config={testEditConfig} selectionModel="checkbox" />
        <EditableTableFooter />
      </EditableTableContainer>
    </div>
  );
};

/**
 * Pattern 11. The edit session table has its own columns, from the server's
 * edit-TestEdit-prices blueprint, chosen by the DataSource `session` config.
 * View shows every column, Edit only the prices. In View, rows can be checked,
 * e.g. for an action on the selected rows.
 */
export const SessionBlueprint = () => (
  <LocalDataSourceProvider>
    <SessionBlueprintTemplate />
  </LocalDataSourceProvider>
);

const confirmSubmitConfig: TableConfig = {
  columns: instrumentColumns.filter(({ name }) =>
    ["ric", "description", "currency", "lotSize"].includes(name),
  ),
  rowSeparators: true,
};

const ConfirmPromptsTemplate = ({
  confirmDiscard,
  confirmSubmit = true,
}: Pick<
  EditableTableContainerProps,
  "confirmDiscard" | "confirmSubmit"
>) => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1000 }}>
      <EditableTableContainer
        allowDelete
        config={keyColumnConfig}
        confirmDiscard={confirmDiscard}
        confirmSubmit={confirmSubmit}
        dataSource={dataSource}
      />
    </div>
  );
};

/**
 * Pattern 12. Save asks the user to confirm, in a Prompt that shows the
 * changed rows, read only, in the columns of the editable table. Cancel,
 * with unsaved changes, asks before discarding them. That Prompt is shown
 * by default.
 */
export const ConfirmPrompts = () => (
  <LocalDataSourceProvider>
    <ConfirmPromptsTemplate confirmSubmit={{ entityName: "instrument" }} />
  </LocalDataSourceProvider>
);

/**
 * Pattern 12, with the text and icons of both Prompts changed, and fewer
 * columns in the table of changed rows.
 */
export const ConfirmPromptsCustomised = () => (
  <LocalDataSourceProvider>
    <ConfirmPromptsTemplate
      confirmDiscard={{
        cancelButtonLabel: "Keep editing",
        confirmButtonLabel: "Discard",
        icon: "error",
        message: "Your edits to these instruments have not been saved.",
        title: "Unsaved instruments",
      }}
      confirmSubmit={{
        cancelButtonLabel: "Back",
        config: confirmSubmitConfig,
        confirmButtonLabel: "Submit",
        icon: "tick",
        message: "These instruments will be updated:",
        title: "Update instruments",
      }}
    />
  </LocalDataSourceProvider>
);

/**
 * Pattern 12, without the Prompts: Save saves, Cancel discards.
 */
export const NoConfirmPrompts = () => (
  <LocalDataSourceProvider>
    <ConfirmPromptsTemplate confirmDiscard={false} confirmSubmit={false} />
  </LocalDataSourceProvider>
);

const associatedLabelConfig: TableConfig = {
  ...instrumentsTableConfig,
  columns: instrumentColumns.map((column) =>
    column.name === "description"
      ? {
          ...column,
          editable: false,
          type: {
            name: "string",
            renderer: {
              name: "example.associated-label",
              associatedField: "currency",
            },
          },
          width: 280,
        }
      : column.name === "currency"
        ? { ...column, hidden: true, label: "Ccy" }
        : column,
  ),
};

const AssociatedLabelTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 900 }}>
      <EditableTableContainer
        config={associatedLabelConfig}
        dataSource={dataSource}
      />
    </div>
  );
};

/**
 * Pattern 13. A cell renderer is given only its own column. Inside an
 * EditableTableContainer, `useTableEditorColumns` gives it the columns of the
 * table, hidden ones included. Here the Description cell shows the currency
 * under the Currency column's label, Ccy, though that column is hidden.
 */
export const ColumnLabelsInCellRenderer = () => (
  <LocalDataSourceProvider>
    <AssociatedLabelTemplate />
  </LocalDataSourceProvider>
);

const ConfirmSubmitReasonTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  const { ask, request, settle } = usePromptRequest<ConfirmSubmitContext>();
  const [reason, setReason] = useState("");
  const [savedReason, setSavedReason] = useState("");
  // read once the user has answered, by a function created before they typed
  const reasonRef = useRef(reason);
  reasonRef.current = reason;

  const confirmSubmit = async (context: ConfirmSubmitContext) => {
    setReason("");
    if (!(await ask(context))) {
      return false;
    }
    // this is where the reason would be sent to the server
    setSavedReason(reasonRef.current);
    return true;
  };

  return (
    <div style={{ width: 1000 }}>
      <div style={{ height: 400 }}>
        <EditableTableContainer
          config={keyColumnConfig}
          confirmSubmit={confirmSubmit}
          dataSource={dataSource}
        />
      </div>
      <Text data-testid="saved-reason">{savedReason}</Text>
      {request ? (
        <ConfirmSubmitPrompt
          config={confirmSubmitConfig}
          confirmButtonProps={{ disabled: reason.trim() === "" }}
          editSession={request.value.editSession}
          entityName="instrument"
          onSettle={settle}
        >
          <FormField>
            <FormFieldLabel>Reason</FormFieldLabel>
            <Input
              bordered
              inputProps={{
                onChange: (e: ChangeEvent<HTMLInputElement>) =>
                  setReason(e.target.value),
              }}
              value={reason}
            />
          </FormField>
        </ConfirmSubmitPrompt>
      ) : null}
    </div>
  );
};

/**
 * Pattern 14. `confirmSubmit` is a function that shows the built-in Submit
 * changes Prompt, `ConfirmSubmitPrompt`, extended with a reason. Confirm is
 * disabled until a reason is given.
 */
export const ConfirmSubmitReason = () => (
  <LocalDataSourceProvider>
    <ConfirmSubmitReasonTemplate />
  </LocalDataSourceProvider>
);

const SaveFromToolbar = () => {
  const { cancel, save } = useTableEditor() ?? {};
  return (
    <>
      <Button onClick={save}>Apply</Button>
      <Button onClick={cancel}>Revert</Button>
    </>
  );
};

interface Answer {
  reject: (error: Error) => void;
  resolve: (confirmed: boolean) => void;
}

const ConfirmSubmitFunctionTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  const [answer, setAnswer] = useState<Answer>();
  const [log, setLog] = useState<string[]>([]);
  const addToLog = (entry: string) => setLog((entries) => [...entries, entry]);

  const confirmSubmit = ({ editSession, force }: ConfirmSubmitContext) => {
    addToLog(`asked: ${editSession.changedRowKeys.length} row, force ${force}`);
    return new Promise<boolean>((resolve, reject) =>
      setAnswer({ reject, resolve }),
    ).finally(() => setAnswer(undefined));
  };

  return (
    <div style={{ width: 1000 }}>
      <div style={{ height: 400 }}>
        <EditableTableContainer
          confirmDiscard={false}
          confirmSubmit={confirmSubmit}
          dataSource={dataSource}
          onError={({ message }, operation) =>
            addToLog(`${operation} error: ${message}`)
          }
          onSaved={() => addToLog("saved")}
        >
          <EditableTableToolbar>
            <TableEditorModeToggle />
            <SaveFromToolbar />
          </EditableTableToolbar>
          <EditableTable config={keyColumnConfig} />
          <EditableTableFooter />
        </EditableTableContainer>
      </div>
      <StackLayout direction="row" gap={1}>
        <Button disabled={!answer} onClick={() => answer?.resolve(true)}>
          Approve
        </Button>
        <Button disabled={!answer} onClick={() => answer?.resolve(false)}>
          Decline
        </Button>
        <Button
          disabled={!answer}
          onClick={() => answer?.reject(Error("approval unavailable"))}
        >
          Fail
        </Button>
      </StackLayout>
      <ul data-testid="log">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ul>
    </div>
  );
};

/**
 * Pattern 14. `confirmSubmit` is a function that waits for an answer given
 * elsewhere on the page. Apply, in the toolbar, saves with
 * `useTableEditor().save`, which asks just as Save does. While waiting, Save,
 * Cancel, Apply and Revert are ignored.
 */
export const ConfirmSubmitFunction = () => (
  <LocalDataSourceProvider>
    <ConfirmSubmitFunctionTemplate />
  </LocalDataSourceProvider>
);

const ALL_CURRENCIES = "All";

// currency suggests the values in the table, in its cells and in the form
// for new rows
const filterInEditModeConfig = withColumnEditOptions({
  ric: { editable: { insert: true, update: false } },
  currency: { editor: { name: "typeahead" } },
});

const FilterInEditModeTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  const [currency, setCurrency] = useState(ALL_CURRENCIES);
  const handleCurrencyChange = (event: SyntheticEvent<HTMLButtonElement>) => {
    const { value } = event.currentTarget;
    setCurrency(value);
    dataSource.filter = {
      filter: value === ALL_CURRENCIES ? "" : `currency = "${value}"`,
    };
  };
  return (
    <StackLayout gap={1} style={{ height: 440, width: 900 }}>
      <ToggleButtonGroup
        aria-label="Currency"
        onChange={handleCurrencyChange}
        value={currency}
      >
        {[ALL_CURRENCIES, ...CURRENCIES].map((value) => (
          <ToggleButton key={value} value={value}>
            {value}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <DataSourceProvider dataSource={dataSource}>
        <div style={{ flex: 1 }}>
          <EditableTableContainer
            config={filterInEditModeConfig}
            createStrategy="form"
            createTitle="New instrument"
            dataSource={dataSource}
          />
        </div>
      </DataSourceProvider>
    </StackLayout>
  );
};

/**
 * Pattern 15. The filter can be changed in Edit mode too. Inside a
 * `FilterProvider`, the edit session holds every row, not just those that
 * pass the filter, and its filter follows the table's. Rows changed in the
 * session stay visible until Save or Cancel, and currency, in its cells and
 * in the form for new rows, suggests values outside the filter. Without a
 * `FilterProvider`, Edit mode keeps the rows, and the filter, it started
 * with.
 */
export const FilterInEditMode = ({
  filterProvider = true,
}: {
  filterProvider?: boolean;
}) => (
  <LocalDataSourceProvider>
    {filterProvider ? (
      <FilterProvider>
        <FilterInEditModeTemplate />
      </FilterProvider>
    ) : (
      <FilterInEditModeTemplate />
    )}
  </LocalDataSourceProvider>
);

/**
 * Pattern 16. An editable table with filters. The page has a context panel;
 * the FilterToggleButton in the table's toolbar shows the current filter and
 * opens or closes a TabbedFilterContainer there. A switch at the top of the
 * page turns cell block editing on and off. A FilterProvider around the page
 * holds the saved filters, and the current filter is applied to the table's
 * DataSource.
 */
export const WithFilters = () => (
  <LocalDataSourceProvider>
    <FilterProvider>
      <EditableTableWithFilters config={keyColumnConfig} />
    </FilterProvider>
  </LocalDataSourceProvider>
);

const ImportWithPreviewTemplate = () => {
  const dataSource = useInstrumentsDataSource();
  return (
    <div style={{ height: 400, width: 1000 }}>
      <EditableTableContainer
        config={keyColumnConfig}
        csvImport={{ dialogTitle: "Import instruments", preview: true }}
        csvTemplate={{ filename: "instruments-template.csv" }}
        dataSource={dataSource}
        showInlineAddRow
      />
    </div>
  );
};

/**
 * Pattern 17. Import a CSV file, with a preview. Download the template, add
 * rows to it and import it: once the file has been checked, its rows are
 * shown in a table, where they can be edited or deleted before Import adds
 * them. In View mode they are saved at once; in Edit mode they join the edit
 * session, to be saved or cancelled with its other changes. A file with
 * errors stays in the import dialog, which lists them.
 */
export const ImportWithPreview = () => (
  <LocalDataSourceProvider>
    <ImportWithPreviewTemplate />
  </LocalDataSourceProvider>
);
