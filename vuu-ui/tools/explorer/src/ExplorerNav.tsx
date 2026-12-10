import { Text, ToggleButton, ToggleButtonGroup } from "@salt-ds/core";
import { VuuLogo } from "@vuu-ui/vuu-icons";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { type ReactNode, type SyntheticEvent, useState } from "react";
import { TablesPanel } from "./TablesPanel";
import { WorkspacesPanel } from "./WorkspacesPanel";

type NavView = "tables" | "workspaces";

export interface ExplorerNavProps {
  /** The foot of the panel, e.g. the connection and the user. */
  footer?: ReactNode;
  /** The foot of the collapsed rail. */
  railFooter?: ReactNode;
}

/**
 * The side panel: the brand, Tables or Workspaces, and a footer. It collapses
 * to a rail of icon buttons.
 */
export const ExplorerNav = ({ footer, railFooter }: ExplorerNavProps) => {
  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState<NavView>("tables");

  const expandTo = (nextView: NavView) => {
    setView(nextView);
    setCollapsed(false);
  };

  if (collapsed) {
    return (
      <nav aria-label="Explorer" className="vuuExplorerNav-rail">
        <VuuLogo className="vuuExplorerNav-logo" size={24} />
        <IconButton
          appearance="transparent"
          aria-label="Expand side panel"
          icon="chevron-double-right"
          onClick={() => setCollapsed(false)}
          sentiment="neutral"
        />
        <IconButton
          appearance="transparent"
          aria-label="Tables"
          icon="box"
          onClick={() => expandTo("tables")}
          sentiment="neutral"
        />
        <IconButton
          appearance="transparent"
          aria-label="Workspaces"
          icon="tabs"
          onClick={() => expandTo("workspaces")}
          sentiment="neutral"
        />
        <div className="vuuExplorerNav-railFooter">{railFooter}</div>
      </nav>
    );
  }

  return (
    <nav aria-label="Explorer" className="vuuExplorerNav">
      <div className="vuuExplorerNav-brand">
        <VuuLogo className="vuuExplorerNav-logo" size={24} />
        <Text className="vuuExplorerNav-title">Vuu Explorer</Text>
        <IconButton
          appearance="transparent"
          aria-label="Collapse side panel"
          icon="chevron-double-left"
          onClick={() => setCollapsed(true)}
          sentiment="neutral"
        />
      </div>
      <ToggleButtonGroup
        aria-label="Show"
        className="vuuExplorerNav-views"
        onChange={(evt: SyntheticEvent<HTMLButtonElement>) =>
          setView(evt.currentTarget.value as NavView)
        }
        value={view}
      >
        <ToggleButton value="tables">Tables</ToggleButton>
        <ToggleButton value="workspaces">Workspaces</ToggleButton>
      </ToggleButtonGroup>
      <div className="vuuExplorerNav-panel">
        {view === "tables" ? <TablesPanel /> : <WorkspacesPanel />}
      </div>
      {footer ? <div className="vuuExplorerNav-footer">{footer}</div> : null}
    </nav>
  );
};
