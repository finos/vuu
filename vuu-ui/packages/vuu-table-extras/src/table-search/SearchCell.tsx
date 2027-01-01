import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { TableCellRendererProps } from "@vuu-ui/vuu-table-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import { applyHighlighting } from "@vuu-ui/vuu-utils/react";

import searchCellCss from "./SearchCell.css";

const classBase = "vuuSearchCell";

export const SearchCell = ({
  column,
  dataRow,
  searchPattern = "",
}: TableCellRendererProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-search-cell",
    css: searchCellCss,
    window: targetWindow,
  });

  //TODO what about click handling

  const valueWithHighlighting = applyHighlighting(
    column.valueFormatter(dataRow[column.name]),
    searchPattern,
  );

  return (
    <div className={classBase} tabIndex={-1}>
      <Icon name="draggable" />
      {valueWithHighlighting}
    </div>
  );
};
