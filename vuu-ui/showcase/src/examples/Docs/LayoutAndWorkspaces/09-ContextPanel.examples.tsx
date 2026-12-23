import { Button, FlexLayout, StackLayout, Text } from "@salt-ds/core";
import {
  type ContextPanelPlacement,
  ModuleContextPanel,
  ShellContextPanel,
  ShellContextPanelProvider,
  useContextPanel,
  useHideContextPanel,
} from "@vuu-ui/core";
import { createContext, type ReactNode, useContext, useState } from "react";

import "./context-panel-examples.css";

/** Context that only a module's own components can see. */
const ModuleName = createContext("");

const ModuleDetails = () => (
  <StackLayout gap={1}>
    <Text>Details from {useContext(ModuleName)}</Text>
    <Button>Edit</Button>
  </StackLayout>
);

const ModuleToolbar = () => {
  const name = useContext(ModuleName);
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  return (
    <FlexLayout align="center" gap={1}>
      <Text styleAs="label">{name}</Text>
      <Button onClick={() => showContextPanel(<ModuleDetails />, name)}>
        Show details
      </Button>
      <Button onClick={hideContextPanel}>Hide</Button>
    </FlexLayout>
  );
};

const Module = ({
  name,
  placement,
}: {
  name: string;
  placement?: ContextPanelPlacement;
}) => (
  <div className="docs-context-panel-module">
    <ModuleName.Provider value={name}>
      <ModuleContextPanel placement={placement}>
        <ModuleToolbar />
      </ModuleContextPanel>
    </ModuleName.Provider>
  </div>
);

const Shell = ({ children }: { children: ReactNode }) => (
  <ShellContextPanelProvider>
    <div className="docs-context-panel-shell">
      <div className="docs-context-panel-content">{children}</div>
      <ShellContextPanel />
    </div>
  </ShellContextPanelProvider>
);

export const SharedPanel = () => {
  const [showBaskets, setShowBaskets] = useState(true);
  return (
    <Shell>
      <Module name="Orders" />
      {showBaskets ? <Module name="Baskets" /> : null}
      <Button onClick={() => setShowBaskets((show) => !show)}>
        {showBaskets ? "Close Baskets" : "Open Baskets"}
      </Button>
    </Shell>
  );
};

export const ModulePanel = () => (
  <Shell>
    <Module name="Orders" />
    <Module name="Baskets" placement="module" />
  </Shell>
);
