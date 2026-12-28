import { Text } from "@salt-ds/core";
import { ContextPanelProvider, type ShowContextPanel } from "@vuu-ui/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import {
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useState,
} from "react";

interface PanelContent {
  content: ReactElement;
  title: string;
}

/**
 * Shows what a component asks to show in the context panel (e.g. the table
 * footer's column picker) in a panel beside the workspace, with a title and
 * a Close button. Children render first; the panel, while open, last.
 */
export const ExplorerContextPanel = ({ children }: { children: ReactNode }) => {
  const [panel, setPanel] = useState<PanelContent>();

  const showContextPanel = useCallback<ShowContextPanel>((content, title) => {
    if (isValidElement(content)) {
      setPanel({ content, title });
    } else {
      console.warn(
        `[ExplorerContextPanel] can't show "${content}": only elements are supported`,
      );
    }
  }, []);
  const hideContextPanel = useCallback(() => setPanel(undefined), []);

  return (
    <ContextPanelProvider
      hideContextPanel={hideContextPanel}
      showContextPanel={showContextPanel}
    >
      {children}
      {panel ? (
        <aside aria-label={panel.title} className="vuuExplorerContextPanel">
          <div className="vuuExplorerContextPanel-header">
            <Text>{panel.title}</Text>
            <IconButton
              appearance="transparent"
              aria-label={`Close ${panel.title}`}
              icon="close"
              onClick={hideContextPanel}
              sentiment="neutral"
            />
          </div>
          <div className="vuuExplorerContextPanel-content">{panel.content}</div>
        </aside>
      ) : null}
    </ContextPanelProvider>
  );
};
