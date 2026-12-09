import { InteractableCard, Text } from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/workspace";
import { useMemo } from "react";
import { LayoutThumbnail } from "./LayoutsPanel";
import { savedWhen, useSavedLayouts } from "./layouts";
import { useTableList } from "./TablesPanel";

const RECENT_LAYOUTS = 3;

const plural = (count: number, noun: string) =>
  `${noun}${count === 1 ? "" : "s"}`;

/**
 * Shown in an empty workspace: what Explorer does, what the server has, and
 * the most recently saved layouts. Tables dragged here open in the
 * workspace.
 */
export const ExplorerStart = () => {
  const tables = useTableList();
  const { namedWorkspaces, openNamedWorkspace } = useWorkspace();
  const { savedLayouts } = useSavedLayouts();

  const moduleCount = useMemo(
    () => new Set(tables?.map(({ module }) => module)).size,
    [tables],
  );
  const recent = useMemo(
    () =>
      [...namedWorkspaces]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT_LAYOUTS),
    [namedWorkspaces],
  );

  const counts: [number | undefined, string][] = [
    [tables?.length, "table"],
    [tables ? moduleCount : undefined, "module"],
    [namedWorkspaces.length, "saved layout"],
  ];

  return (
    <div className="vuuExplorerStart">
      <Text className="vuuExplorerStart-title" styleAs="display3">
        Vuu Explorer
      </Text>
      <Text color="secondary">
        Browse the tables on your Vuu server, open them side by side in
        workspaces, and save the layouts you want to come back to.
      </Text>
      <Text color="secondary">
        Drag a table here from the side panel, or select it there to open it.
      </Text>
      <div className="vuuExplorerStart-counts">
        {counts.map(([count, noun]) =>
          count === undefined ? null : (
            <Text key={noun} styleAs="label" color="secondary">
              <strong>{count}</strong> {plural(count, noun)}
            </Text>
          ),
        )}
      </div>
      {recent.length > 0 ? (
        <section
          aria-label="Recent layouts"
          className="vuuExplorerStart-recent"
        >
          <Text className="vuuExplorerStart-heading" styleAs="label">
            Recent layouts
          </Text>
          <div className="vuuExplorerStart-cards">
            {recent.map(({ id, name, updatedAt }) => {
              const info = savedLayouts[id];
              return (
                <InteractableCard
                  aria-label={`Open ${name}`}
                  className="vuuExplorerStart-card"
                  key={id}
                  onClick={() => void openNamedWorkspace(id)}
                >
                  {info ? <LayoutThumbnail info={info} /> : null}
                  <Text>
                    <strong>{name}</strong>
                  </Text>
                  <Text color="secondary" styleAs="label">
                    {savedWhen(updatedAt)}
                  </Text>
                </InteractableCard>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
};
