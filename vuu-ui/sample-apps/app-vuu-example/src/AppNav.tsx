import { Button, Text, ToggleButton, ToggleButtonGroup } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { VuuLogo } from "@vuu-ui/vuu-icons";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { isWildcardSchema, wordify } from "@vuu-ui/vuu-utils";
import {
  useWorkspace,
  useWorkspaceDragSource,
  WorkspaceDragSourceScope,
} from "@vuu-ui/core/workspace";
import { type SyntheticEvent, useEffect, useMemo, useState } from "react";
import {
  type AppFeature,
  featurePanelTemplate,
  features,
} from "./FeaturePanel";
import { SavedWorkspaces } from "./SavedWorkspaces";

type NavView = "features" | "tables" | "workspaces";

const customFeatures = features.filter(
  ({ leftNavLocation = "vuu-features" }) => leftNavLocation === "vuu-features",
);
/** The feature that shows any table. */
const tableFeature = features.find(({ featureProps }) =>
  isWildcardSchema(featureProps?.vuuTables),
);

const byModuleThenName = (a: VuuTable, b: VuuTable) =>
  a.module.localeCompare(b.module) || a.table.localeCompare(b.table);

/** The tables of the server, by module then name. */
const useTables = () => {
  const { getServerAPI } = useData();
  const [tables, setTables] = useState<VuuTable[]>([]);
  useEffect(() => {
    let active = true;
    getServerAPI()
      .then((serverAPI) => serverAPI.getTableList())
      .then(
        ({ tables }) => active && setTables([...tables].sort(byModuleThenName)),
        (err) => console.warn(`[AppNav] unable to list tables: ${err}`),
      );
    return () => {
      active = false;
    };
  }, [getServerAPI]);
  return tables;
};

/** Drag onto a workspace, or select to add to the active workspace. */
const FeatureItem = ({
  feature,
  table,
}: {
  feature: AppFeature;
  table?: VuuTable;
}) => {
  const template = useMemo(
    () => featurePanelTemplate(feature, table),
    [feature, table],
  );
  const dragSource = useWorkspaceDragSource(template);
  const { addToActiveWorkspace } = useWorkspace();
  return (
    <li {...dragSource} className="vuuAppNav-item">
      <Button
        appearance="transparent"
        className="vuuAppNav-itemButton"
        onClick={() => addToActiveWorkspace(template)}
        sentiment="neutral"
      >
        {table ? wordify(table.table) : feature.title}
      </Button>
    </li>
  );
};

const TableItems = ({
  feature,
  tables,
}: {
  feature: AppFeature;
  tables: VuuTable[];
}) => {
  const modules = [...new Set(tables.map(({ module }) => module))];
  return modules.map((module) => (
    <section aria-label={`${module} tables`} key={module}>
      <Text className="vuuAppNav-heading" color="secondary" styleAs="label">
        {module}
      </Text>
      <ul className="vuuAppNav-list">
        {tables
          .filter((table) => table.module === module)
          .map((table) => (
            <FeatureItem feature={feature} key={table.table} table={table} />
          ))}
      </ul>
    </section>
  ));
};

/**
 * The features and tables that can be added to a workspace, and the saved
 * workspaces of the user. It collapses to leave more room for the workspace.
 */
export const AppNav = () => {
  const tables = useTables();
  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState<NavView>("features");

  if (collapsed) {
    return (
      <nav aria-label="Application" className="vuuAppNav vuuAppNav-collapsed">
        <IconButton
          appearance="transparent"
          aria-label="Expand navigation"
          icon="chevron-double-right"
          onClick={() => setCollapsed(false)}
          sentiment="neutral"
        />
      </nav>
    );
  }

  return (
    <nav aria-label="Application" className="vuuAppNav">
      <div className="vuuAppNav-header">
        <VuuLogo />
        <IconButton
          appearance="transparent"
          aria-label="Collapse navigation"
          icon="chevron-double-left"
          onClick={() => setCollapsed(true)}
          sentiment="neutral"
        />
      </div>
      <ToggleButtonGroup
        aria-label="Show"
        className="vuuAppNav-views"
        onChange={(evt: SyntheticEvent<HTMLButtonElement>) =>
          setView(evt.currentTarget.value as NavView)
        }
        value={view}
      >
        <ToggleButton value="features">Features</ToggleButton>
        <ToggleButton value="tables">Tables</ToggleButton>
        <ToggleButton value="workspaces">Workspaces</ToggleButton>
      </ToggleButtonGroup>
      <div className="vuuAppNav-content">
        <WorkspaceDragSourceScope>
          {view === "features" ? (
            <ul aria-label="Features" className="vuuAppNav-list">
              {customFeatures.map((feature) => (
                <FeatureItem feature={feature} key={feature.name} />
              ))}
            </ul>
          ) : null}
          {view === "tables" && tableFeature ? (
            <TableItems feature={tableFeature} tables={tables} />
          ) : null}
        </WorkspaceDragSourceScope>
        {view === "workspaces" ? <SavedWorkspaces /> : null}
      </div>
    </nav>
  );
};
