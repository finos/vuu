import { useTableEditorColumns } from "@vuu-ui/vuu-table-extras";
import type { TableCellProps } from "@vuu-ui/vuu-table-types";
import { isTypeDescriptor, registerComponent } from "@vuu-ui/vuu-utils";

/**
 * Renders the cell's value, followed by the value of the column named by
 * the renderer's associatedField, under that column's label. The label is
 * read from the columns of the EditableTable; the column name is shown
 * where there is no label.
 */
export const AssociatedLabelCell = ({ column, dataRow }: TableCellProps) => {
  const columns = useTableEditorColumns();
  const renderer = isTypeDescriptor(column.type)
    ? column.type.renderer
    : undefined;
  const associatedField =
    renderer && "associatedField" in renderer
      ? renderer.associatedField
      : undefined;
  const associatedColumn = columns?.find(
    ({ name }) => name === associatedField,
  );
  const associatedLabel = associatedColumn?.label ?? associatedField;
  return (
    <span>
      {String(dataRow[column.name] ?? "")}
      {associatedField ? (
        <span style={{ color: "var(--salt-content-secondary-foreground)" }}>
          {` (${associatedLabel} ${String(dataRow[associatedField] ?? "")})`}
        </span>
      ) : null}
    </span>
  );
};

registerComponent(
  "example.associated-label",
  AssociatedLabelCell,
  "cell-renderer",
  { userCanAssign: false },
);
