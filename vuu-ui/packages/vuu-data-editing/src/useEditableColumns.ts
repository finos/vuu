import type {
  DataEditable,
  DataValueEditor,
  TableSchema,
} from "@vuu-ui/vuu-data-types";
import type {
  ColumnDescriptor,
  DataValueTypeDescriptor,
} from "@vuu-ui/vuu-table-types";
import { isCalculatedColumn, isDataValueEditable } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";
import { UNDO_CELL_RENDERER } from "./UndoCellRenderer";

/** Columns maintained by the Vuu server, never editable by default. */
export const DEFAULT_READ_ONLY_COLUMNS = [
  "vuuCreatedTimestamp",
  "vuuUpdatedTimestamp",
  "vuuMsg",
] as const;

/** The client-side column that hosts the `UndoCellRenderer`. */
export const UNDO_COLUMN: ColumnDescriptor = {
  name: "undo",
  source: "client",
  width: 80,
  type: {
    name: "string",
    renderer: {
      name: UNDO_CELL_RENDERER,
    },
  },
};

export interface EditableColumnsHookProps {
  /**
   * Column descriptors used in view mode and in edit mode. Each mode shows
   * those its data has: `schema` in view mode, `editSchema` in edit mode.
   * A column's `editable` narrows what the server schema allows, its
   * `editor` is used as the cell editor in edit mode.
   */
  columns: readonly ColumnDescriptor[];
  /**
   * Whether the table is currently showing the edit session. Typically
   * `isEditSessionReady` from `useEditableTable`. When false, editing is
   * switched off for every column.
   */
  isEditing: boolean;
  /**
   * The schema of the table shown. In view mode, a column in `columns` but
   * not in the schema is not shown. In edit mode, a column the schema marks
   * as not editable can never be edited, whatever the column descriptor
   * says; columns with no `editable` flag in the schema are editable.
   */
  schema?: TableSchema;
  /**
   * Append the client-side undo column while editing. Pass a partial
   * descriptor to override defaults such as width.
   */
  undoColumn?: boolean | Partial<ColumnDescriptor>;
  /**
   * Append the session table's `vuuAction` column while editing, either
   * hidden (it still drives row styling) or visible. Not appended when
   * `editSchema` is known and has no `vuuAction`: a session table has it only
   * if its server-side blueprint declares it.
   */
  actionColumn?: "hidden" | "visible" | false;
  /**
   * @deprecated edit-mode columns always come from `columns`, limited to
   * those in `editSchema`.
   */
  columnsDiverge?: boolean;
  /**
   * The columns of the edit session, `editSchema` from `useEditableTable`.
   * In edit mode, a column in `columns` but not in `editSchema` is not shown.
   */
  editSchema?: TableSchema;
}

const typeName = (
  column: ColumnDescriptor,
): DataValueTypeDescriptor["name"] => {
  if (typeof column.type === "string") {
    return column.type;
  } else if (column.type) {
    return column.type.name;
  }
  return "string";
};

const isReadOnlyColumn = (name: string) =>
  (DEFAULT_READ_ONLY_COLUMNS as readonly string[]).includes(name);

/**
 * Combines the schema and column `editable` values. The column can only
 * narrow what the schema allows.
 */
export const narrowEditable = (
  schemaEditable: DataEditable = true,
  columnEditable: DataEditable = true,
): DataEditable => {
  if (schemaEditable === true) {
    return columnEditable;
  } else if (schemaEditable === false || columnEditable === false) {
    return false;
  }
  const insert =
    isDataValueEditable({ editable: schemaEditable }, "insert") &&
    isDataValueEditable({ editable: columnEditable }, "insert");
  const update =
    isDataValueEditable({ editable: schemaEditable }, "update") &&
    isDataValueEditable({ editable: columnEditable }, "update");
  return insert === update ? insert : { insert, update };
};

/**
 * The cell renderer used to edit a value. A typeahead is edited in a
 * typeahead-cell, given the editor's options. The server suggests values of
 * string columns only, so a typeahead on any other column is left to the
 * default input-cell. A column that can be neither inserted nor updated
 * shows its value, not an editor.
 */
const withEditor = (
  column: ColumnDescriptor,
  editor?: DataValueEditor,
): ColumnDescriptor => {
  if (
    editor === undefined ||
    (editor.name === "typeahead" &&
      (column.serverDataType ?? typeName(column)) !== "string") ||
    (!isDataValueEditable(column, "insert") &&
      !isDataValueEditable(column, "update"))
  ) {
    return column;
  }
  return {
    ...column,
    type: {
      name: typeName(column),
      renderer:
        editor.name === "typeahead"
          ? { ...editor, name: "typeahead-cell" }
          : editor,
    } as DataValueTypeDescriptor,
  };
};

const toViewColumn = (column: ColumnDescriptor) =>
  column.editable === undefined || column.editable === false
    ? column
    : { ...column, editable: false };

/**
 * Keeps the columns the schema has. Client and calculated columns are never
 * in a schema, so they are kept. Without a schema, every column is kept.
 */
const inSchema =
  (schema?: TableSchema) =>
  ({ name, source }: ColumnDescriptor) =>
    schema === undefined ||
    source === "client" ||
    isCalculatedColumn(name) ||
    schema.columns.some((column) => column.name === name);

/**
 * Builds edit-mode column descriptors. Exposed for use outside React, e.g. in
 * tests or when composing a TableConfig by hand. Most code should use
 * `useEditableColumns`.
 */
export const getEditableColumns = ({
  actionColumn = false,
  columns,
  editSchema,
  isEditing,
  schema: schemaProp,
  undoColumn = false,
}: EditableColumnsHookProps): readonly ColumnDescriptor[] => {
  if (!isEditing) {
    const viewColumns = schemaProp
      ? columns.filter(inSchema(schemaProp))
      : columns;
    return viewColumns.some(
      (c) => c.editable !== undefined && c.editable !== false,
    )
      ? viewColumns.map(toViewColumn)
      : viewColumns;
  }

  const schema = schemaProp ?? editSchema;
  const baseColumns = columns.filter(inSchema(editSchema));

  const editColumns = baseColumns.map<ColumnDescriptor>((column) => {
    if (column.source === "client") {
      return column;
    } else if (isReadOnlyColumn(column.name)) {
      return column.editable === undefined
        ? column
        : { ...column, editable: false };
    }
    const schemaColumn = schema?.columns.find(
      ({ name }) => name === column.name,
    );
    const editable = narrowEditable(schemaColumn?.editable, column.editable);
    return withEditor({ ...column, editable }, column.editor);
  });

  if (
    actionColumn &&
    (editSchema === undefined ||
      editSchema.columns.some(({ name }) => name === "vuuAction"))
  ) {
    editColumns.push({
      hidden: actionColumn === "hidden",
      name: "vuuAction",
      serverDataType: "string",
    });
  }
  if (undoColumn) {
    editColumns.push(
      undoColumn === true ? UNDO_COLUMN : { ...UNDO_COLUMN, ...undoColumn },
    );
  }

  return editColumns;
};

/**
 * Maps view-mode column descriptors to edit-mode descriptors and adds the
 * action and undo columns. Editability comes from the schema, narrowed by
 * each column's `editable`; a column's `editor` becomes its cell editor.
 *
 * When `isEditing` is false, editing is switched off for every column.
 *
 * @example
 * const columns = useEditableColumns({
 *   columns: [
 *     { name: "ric", editable: { insert: true, update: false } },
 *     {
 *       name: "currency",
 *       editor: { name: "dropdown-cell", values: ["EUR", "GBP", "USD"] },
 *     },
 *     { name: "lastUpdate", editable: false },
 *   ],
 *   isEditing: isEditSessionReady,
 *   schema: dataSource.tableSchema,
 *   undoColumn: true,
 *   actionColumn: "hidden",
 * });
 */
export const useEditableColumns = ({
  actionColumn,
  columns,
  editSchema,
  isEditing,
  schema,
  undoColumn,
}: EditableColumnsHookProps) =>
  useMemo(
    () =>
      getEditableColumns({
        actionColumn,
        columns,
        editSchema,
        isEditing,
        schema,
        undoColumn,
      }),
    [actionColumn, columns, editSchema, isEditing, schema, undoColumn],
  );
