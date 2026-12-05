import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import {
  DataEditingProvider,
  DEFAULT_READ_ONLY_COLUMNS,
  EDIT_ACTION_ROW_CLASS_NAME_GENERATOR,
  type EditSession,
  getEditableColumns,
} from "@vuu-ui/vuu-data-editing";
import type { DataSource, TableSchema } from "@vuu-ui/vuu-data-types";
import { Table } from "@vuu-ui/vuu-table";
import type { ColumnDescriptor, TableConfig } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/core";
import { isTextColumnInSchema } from "@vuu-ui/vuu-utils";
import cx from "clsx";
import {
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { TableEditorContext } from "../table-editor/TableEditorContext";
import {
  ConfirmPrompt,
  type ConfirmPromptBaseProps,
  type ConfirmPromptProps,
} from "./ConfirmPrompt";

import confirmSubmitCss from "./ConfirmSubmit.css";

/** The Prompt shown when the user saves the changes of an edit session. */
export interface ConfirmSubmitOptions extends ConfirmPromptProps {
  /**
   * The table of changed rows. Defaults to the columns of the
   * `EditableTable`. Every column is shown read only.
   */
  config?: TableConfig;
  /** What a row is, used in the default `message`. @default "row" */
  entityName?: string;
  /** @default "info-circle" */
  icon?: string;
  /** @default "Are you sure you want to change the following <entityName>s" */
  message?: ConfirmPromptProps["message"];
  /** @default "Submit changes" */
  title?: string;
}

/**
 * Takes the `confirmSubmit` options and `Prompt` props, e.g.
 * `confirmButtonProps` to disable Confirm, or `customAction`.
 */
export interface ConfirmSubmitPromptProps
  extends ConfirmSubmitOptions,
    Omit<
      ConfirmPromptBaseProps,
      keyof ConfirmSubmitOptions | "children" | "onSettle"
    > {
  /** Shown below the changed rows, e.g. a field for a reason. */
  children?: ReactNode;
  /**
   * The table of changed rows. Defaults, within an
   * `EditableTableContainer`, to the columns of its `EditableTable`,
   * otherwise to those of the edit session. Every column is shown read only.
   */
  config?: TableConfig;
  /** The session being saved, from the `ConfirmSubmitContext`. */
  editSession: EditSession;
  /** Called once per answer: true for Confirm, false for Cancel or close. */
  onSettle: (confirmed: boolean) => void;
}

const classBase = "vuuConfirmSubmit";
const ACTION_COLUMN = "vuuAction";

const formatKey = (key: string, quoted: boolean) =>
  quoted ? JSON.stringify(key) : key;

const getSessionColumns = (schema?: TableSchema): ColumnDescriptor[] =>
  schema?.columns.filter(
    ({ name }) =>
      name !== ACTION_COLUMN &&
      !(DEFAULT_READ_ONLY_COLUMNS as readonly string[]).includes(name),
  ) ?? [];

/**
 * A data source of the rows changed in the edit session, as they are when
 * this first renders. Undefined if the session table is not known.
 */
const useChangedRows = (
  editSession: EditSession,
  schema: TableSchema | undefined,
) => {
  const { VuuDataSource } = useData();
  const [dataSource] = useState<DataSource | undefined>(() => {
    const { changedRowKeys, sessionDataSource } = editSession;
    if (schema === undefined || sessionDataSource?.table === undefined) {
      return undefined;
    }
    const quoted = isTextColumnInSchema(schema, schema.key);
    const keys = changedRowKeys.map((key) => formatKey(key, quoted));
    return new VuuDataSource({
      columns: sessionDataSource.columns,
      filterSpec: { filter: `${schema.key} in [${keys.join(",")}]` },
      table: sessionDataSource.table,
    });
  });

  // The Table suspends the data source when it unmounts, unsubscribe after.
  // Cancelled if the effect runs again, as it does in StrictMode.
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    clearTimeout(timeoutRef.current);
    return () => {
      timeoutRef.current = setTimeout(() => {
        if (
          dataSource &&
          dataSource.status !== "unsubscribed" &&
          dataSource.status !== "initialising"
        ) {
          dataSource.unsubscribe();
        }
      }, 0);
    };
  }, [dataSource]);

  return dataSource;
};

/**
 * The "Submit changes" Prompt that `EditableTableContainer` shows for
 * `confirmSubmit`: the changed rows of an edit session, read only, with
 * Cancel and Confirm. To extend it, render it yourself from a `confirmSubmit`
 * function, with `children`. It can be rendered inside or outside the
 * container. Render it only while asking: it shows the rows that were
 * changed when it was mounted.
 *
 * @example
 * const { ask, request, settle } = usePromptRequest<ConfirmSubmitContext>();
 * <EditableTableContainer confirmSubmit={ask} ... />
 * {request ? (
 *   <ConfirmSubmitPrompt
 *     config={config}
 *     editSession={request.value.editSession}
 *     onSettle={settle}
 *   >
 *     <ReasonField />
 *   </ConfirmSubmitPrompt>
 * ) : null}
 */
export const ConfirmSubmitPrompt = ({
  children,
  className,
  config,
  editSession,
  entityName = "row",
  icon = "info-circle",
  initialFocusedItem = children ? undefined : "confirm",
  message = `Are you sure you want to change the following ${entityName}s`,
  title = "Submit changes",
  ...promptProps
}: ConfirmSubmitPromptProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-confirm-submit",
    css: confirmSubmitCss,
    window: targetWindow,
  });

  const context = useContext(TableEditorContext);
  const editor = context?.editSession === editSession ? context : undefined;
  const schema =
    editor?.editableTable?.editSchema ??
    editSession.sessionDataSource?.tableSchema;
  const dataSource = useChangedRows(editSession, schema);
  const editorColumns = editor?.columns;

  const tableConfig = useMemo<TableConfig>(() => {
    const columns = getEditableColumns({
      columns: (config?.columns ??
        editorColumns ??
        getSessionColumns(schema)) as ColumnDescriptor[],
      isEditing: false,
      schema,
    }).map<ColumnDescriptor>((column) => ({
      ...column,
      resizeable: false,
      sortable: false,
    }));
    // hidden, it drives the row styling
    const addActionColumn =
      schema?.columns.some(({ name }) => name === ACTION_COLUMN) &&
      !columns.some(({ name }) => name === ACTION_COLUMN);
    return {
      ...config,
      columns: addActionColumn
        ? columns.concat({
            hidden: true,
            name: ACTION_COLUMN,
            serverDataType: "string",
          })
        : columns,
      rowClassNameGenerators: (config?.rowClassNameGenerators ?? []).concat(
        EDIT_ACTION_ROW_CLASS_NAME_GENERATOR,
      ),
    };
  }, [config, editorColumns, schema]);

  return (
    <ConfirmPrompt
      data-testid="confirm-submit"
      {...promptProps}
      className={cx(classBase, className)}
      icon={icon}
      initialFocusedItem={initialFocusedItem}
      title={title}
    >
      <div className={`${classBase}-content`}>
        <span className={`${classBase}-message`}>{message}</span>
        {dataSource ? (
          <DataEditingProvider editSession={editSession}>
            <Table
              className={`${classBase}-table`}
              config={tableConfig}
              dataSource={dataSource}
              height="var(--vuuConfirmSubmit-tableHeight, 240px)"
              renderBufferSize={10}
              selectionModel="none"
              showColumnHeaderMenus={false}
            />
          </DataEditingProvider>
        ) : null}
        {children}
      </div>
    </ConfirmPrompt>
  );
};
