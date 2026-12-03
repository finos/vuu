import { Tooltip } from "@salt-ds/core";
import { parseChangeDescription } from "@vuu-ui/vuu-data-test";
import { useTableEditorColumns } from "@vuu-ui/vuu-table-extras";
import type { TableCellRendererProps } from "@vuu-ui/vuu-table-types";
import { registerComponent } from "@vuu-ui/vuu-utils";
import { Fragment } from "react";

const classBase = "ChangeCell";

/**
 * A `change` or `editChange` description, e.g. "soft changed to 1000,
 * warning changed to 2000". Each column is shown by its label in the
 * table, and each value is styled apart from the text around it. A tooltip
 * lists the changes one per line. A description that isn't a list of
 * column changes, e.g. "New limit", is shown as it is.
 */
export const ChangeCell = ({ column, dataRow }: TableCellRendererProps) => {
  const columns = useTableEditorColumns();
  const description = String(dataRow[column.name] ?? "");
  const changes = parseChangeDescription(description);
  if (changes === undefined) {
    return <span className={classBase}>{description}</span>;
  }

  const label = (name: string) =>
    columns?.find((col) => col.name === name)?.label ?? name;
  const lines = changes.map(({ column, value }) => (
    <Fragment key={column}>
      {label(column)} changed to{" "}
      <span className={`${classBase}-value`}>{value}</span>
    </Fragment>
  ));

  return (
    <Tooltip
      content={
        <div className={`${classBase}-tooltip`}>
          {lines.map((line) => (
            <div key={line.key}>{line}</div>
          ))}
        </div>
      }
      placement="bottom"
    >
      <span className={classBase}>
        {lines.map((line, i) => (
          <Fragment key={line.key}>
            {i > 0 ? ", " : null}
            {line}
          </Fragment>
        ))}
      </span>
    </Tooltip>
  );
};

registerComponent("limit-change-cell", ChangeCell, "cell-renderer", {
  userCanAssign: false,
});
