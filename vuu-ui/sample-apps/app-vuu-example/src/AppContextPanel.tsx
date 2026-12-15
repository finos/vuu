import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
} from "@vuu-ui/core";
import { isValidElement, type ReactNode, useCallback, useState } from "react";

/**
 * Lays out the application, with a context panel beside the content. Features
 * show settings there, e.g. for the columns of a table.
 */
export const AppContextPanel = ({ children }: { children: ReactNode }) => {
  const [panel, setPanel] = useState<ContextPanelProps>();
  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setPanel({ content, expanded: true, title });
    }
  }, []);
  const hideContextPanel = useCallback(() => setPanel(undefined), []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      <div className="vuuApp">
        {children}
        <ContextPanel {...panel} />
      </div>
    </ContextPanelProvider>
  );
};
