import { InteractableCard, Text } from "@salt-ds/core";
import { useWorkspace } from "@vuu-ui/core/workspace";
import { useMemo } from "react";
import { useTableList } from "./TablesPanel";

const RECENT_WORKSPACES = 3;

const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});

/** "Changed today", or the day it last changed, e.g. "Changed 3 Dec". */
const changedWhen = (isoDate: string, now = new Date()) => {
  const date = new Date(isoDate);
  return `Changed ${
    date.toDateString() === now.toDateString()
      ? "today"
      : dayFormat.format(date)
  }`;
};

const plural = (count: number, noun: string) =>
  `${noun}${count === 1 ? "" : "s"}`;

/**
 * Shown in an empty workspace: what Explorer does, what the server has, and
 * the other workspaces changed most recently. Tables dragged here open in
 * the workspace.
 */
export const ExplorerStart = () => {
  const tables = useTableList();
  const { activeWorkspaceId, namedWorkspaces, setActiveWorkspace } =
    useWorkspace();

  const moduleCount = useMemo(
    () => new Set(tables?.map(({ module }) => module)).size,
    [tables],
  );
  const recent = useMemo(
    () =>
      namedWorkspaces
        .filter(({ id }) => id !== activeWorkspaceId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, RECENT_WORKSPACES),
    [activeWorkspaceId, namedWorkspaces],
  );

  const counts: [number | undefined, string][] = [
    [tables?.length, "table"],
    [tables ? moduleCount : undefined, "module"],
    [namedWorkspaces.length, "workspace"],
  ];

  return (
    <div className="vuuExplorerStart">
      <Text className="vuuExplorerStart-title" styleAs="display3">
        Vuu Explorer
      </Text>
      <Text color="secondary">
        Browse the tables on your Vuu server and open them side by side in
        workspaces. Workspaces save themselves as you work.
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
          aria-label="Recent workspaces"
          className="vuuExplorerStart-recent"
        >
          <Text className="vuuExplorerStart-heading" styleAs="label">
            Recent workspaces
          </Text>
          <div className="vuuExplorerStart-cards">
            {recent.map(({ id, name, updatedAt }) => (
              <InteractableCard
                aria-label={`Open ${name}`}
                className="vuuExplorerStart-card"
                key={id}
                onClick={() =>
                  void setActiveWorkspace(id).catch(() => undefined)
                }
              >
                <Text>
                  <strong>{name}</strong>
                </Text>
                <Text color="secondary" styleAs="label">
                  {changedWhen(updatedAt)}
                </Text>
              </InteractableCard>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
};
