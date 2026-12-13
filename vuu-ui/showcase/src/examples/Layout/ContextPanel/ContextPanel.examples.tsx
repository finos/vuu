import { Button, FlexLayout, StackLayout, Text } from "@salt-ds/core";
import {
  ContextPanel,
  type ContextPanelProps,
  ContextPanelProvider,
  type ShowContextPanel,
  useContextPanel,
  useHideContextPanel,
} from "@vuu-ui/core";
import { isValidElement, type ReactNode, useCallback, useState } from "react";

const Details = ({ name }: { name: string }) => (
  <StackLayout gap={1}>
    <Text>Details of {name}</Text>
    <Button>Edit {name}</Button>
  </StackLayout>
);

const Content = () => {
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  return (
    <FlexLayout gap={1} padding={1} style={{ flex: 1 }}>
      <Button
        onClick={() => showContextPanel(<Details name="VOD.L" />, "Vodafone")}
      >
        Show Vodafone
      </Button>
      <Button onClick={() => showContextPanel(<Details name="BP.L" />, "BP")}>
        Show BP
      </Button>
      <Button onClick={hideContextPanel}>Hide</Button>
    </FlexLayout>
  );
};

const PageWithContextPanel = ({
  children,
  overlay,
}: {
  children: ReactNode;
  overlay?: boolean;
}) => {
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
      <FlexLayout gap={0} style={{ height: 400, width: "100%" }}>
        {children}
        <ContextPanel {...panel} overlay={overlay} />
      </FlexLayout>
    </ContextPanelProvider>
  );
};

/** The panel takes its own column, beside the content. */
export const InlineContextPanel = () => (
  <PageWithContextPanel>
    <Content />
  </PageWithContextPanel>
);

/** The panel slides out over the content. */
export const OverlayContextPanel = () => (
  <PageWithContextPanel overlay>
    <Content />
  </PageWithContextPanel>
);

/** A provider on its own shows the content in a Dialog. */
export const WithoutContextPanel = () => (
  <ContextPanelProvider>
    <Content />
  </ContextPanelProvider>
);
