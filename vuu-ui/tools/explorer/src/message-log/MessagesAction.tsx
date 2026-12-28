import { useContextPanel } from "@vuu-ui/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useDataSource } from "@vuu-ui/vuu-utils";
import { MessageLogPanel } from "./MessageLogPanel";

/**
 * A table footer button that opens the table's messages in the context panel.
 * It reads the table's data source from DataSourceProvider.
 */
export const MessagesAction = ({ title }: { title: string }) => {
  const dataSource = useDataSource(true);
  const showContextPanel = useContextPanel();
  return (
    <IconButton
      appearance="transparent"
      aria-label="Messages"
      data-action="table-messages"
      data-embedded
      icon="activity"
      onClick={() => {
        // set once the data source subscribes
        const clientViewportId = dataSource.viewport ?? "";
        showContextPanel(
          <MessageLogPanel
            clientViewportId={clientViewportId}
            key={clientViewportId}
          />,
          `Messages · ${title}`,
        );
      }}
      sentiment="neutral"
    />
  );
};
