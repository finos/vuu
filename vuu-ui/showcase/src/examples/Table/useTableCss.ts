import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import tableCss from "@vuu-ui/vuu-table/src/Table.css?inline";

/**
 * Cell styles are part of the Table's stylesheet. An example that renders a
 * TableCell on its own, outside a Table, injects that stylesheet itself.
 */
export const useTableCss = () => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-table",
    css: tableCss,
    window: targetWindow,
  });
};
