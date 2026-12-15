import type { RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { isTypeDescriptor } from "@vuu-ui/vuu-utils";

/** The renderers an editable column has if it doesn't name one. */
const DEFAULT_EDITORS = ["input-cell", "temporal-input-cell"];

/** Comparable text of an object, whatever the order of its properties. */
const serialize = (value: object) =>
  JSON.stringify(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));

/** What a column says about the values it can hold, as comparable text. */
const describeValues = ({ serverDataType, type }: RuntimeColumnDescriptor) => {
  const typeName = isTypeDescriptor(type) ? type.name : type;
  const renderer = isTypeDescriptor(type) ? type.renderer : undefined;
  const rules = isTypeDescriptor(type) ? (type.rules ?? []) : [];

  let editor = "";
  if (
    renderer &&
    !("name" in renderer && DEFAULT_EDITORS.includes(renderer.name))
  ) {
    editor = serialize(
      "values" in renderer
        ? { ...renderer, values: renderer.values.toSorted() }
        : renderer,
    );
  }

  return JSON.stringify([
    serverDataType === "long" ? "int" : (serverDataType ?? "string"),
    // number and string add nothing to the server type
    typeName === "number" || typeName === "string" ? undefined : typeName,
    editor,
    rules.map(({ message: _, ...rule }) => serialize(rule)).sort(),
  ]);
};

/**
 * True if one value can sensibly be set in both columns. Columns with an
 * editGroup go with those of the same group. Others go together if they have
 * the same data type, editor, with the same list of values, and rules.
 */
export const canEditTogether = (
  column1: RuntimeColumnDescriptor,
  column2: RuntimeColumnDescriptor,
) => {
  if (column1.name === column2.name) return true;
  if (column1.editGroup !== undefined || column2.editGroup !== undefined) {
    return column1.editGroup === column2.editGroup;
  }
  return describeValues(column1) === describeValues(column2);
};
