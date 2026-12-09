import {
  InteractableCard,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  Text,
} from "@salt-ds/core";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { useWorkspace } from "@vuu-ui/workspace";
import { useMemo, useState } from "react";
import { DeleteLayoutDialog } from "./DeleteLayoutDialog";
import { EditLayoutDialog } from "./EditLayoutDialog";
import { type SavedLayoutInfo, savedWhen, useSavedLayouts } from "./layouts";

const NO_GROUP = "Other";

export const LayoutThumbnail = ({
  info,
  showLabels = false,
}: {
  info: SavedLayoutInfo;
  showLabels?: boolean;
}) => (
  <span
    aria-hidden={!showLabels}
    className="vuuExplorerLayoutThumbnail"
    style={{
      gridTemplateColumns: `repeat(${Math.max(info.columns, 1)}, 1fr)`,
      gridTemplateRows: `repeat(${Math.max(info.rows, 1)}, 1fr)`,
    }}
  >
    {info.panels.map(({ column, label, row }, index) => (
      <span
        className="vuuExplorerLayoutThumbnail-panel"
        // biome-ignore lint/suspicious/noArrayIndexKey: panels have no other identity here
        key={index}
        style={{ gridColumn: column, gridRow: row }}
      >
        {showLabels ? label : null}
      </span>
    ))}
  </span>
);

const tablesLabel = (count: number) =>
  `${count} ${count === 1 ? "table" : "tables"}`;

/**
 * The user's saved layouts, by group. Opening one adds it as a new workspace
 * tab.
 */
export const LayoutsPanel = () => {
  const { namedWorkspaces, openNamedWorkspace } = useWorkspace();
  const { savedLayouts } = useSavedLayouts();
  const [action, setAction] = useState<{
    id: string;
    name: string;
    type: "delete" | "rename";
  }>();
  const closeAction = () => setAction(undefined);

  const groups = useMemo(() => {
    const result = new Map<string, typeof namedWorkspaces>();
    for (const workspace of [...namedWorkspaces].sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const group = savedLayouts[workspace.id]?.group || NO_GROUP;
      result.set(group, [...(result.get(group) ?? []), workspace]);
    }
    return [...result].sort(([a], [b]) =>
      a === NO_GROUP ? 1 : b === NO_GROUP ? -1 : a.localeCompare(b),
    );
  }, [namedWorkspaces, savedLayouts]);

  if (namedWorkspaces.length === 0) {
    return (
      <div className="vuuExplorerLayouts">
        <Text color="secondary">
          No saved layouts yet. Use Save layout to save the open workspace.
        </Text>
      </div>
    );
  }

  return (
    <div className="vuuExplorerLayouts">
      {groups.map(([group, workspaces]) => (
        <section aria-label={group} key={group}>
          <Text className="vuuExplorerLayouts-group" styleAs="label">
            {group}
          </Text>
          {workspaces.map(({ id, name, updatedAt }) => {
            const info = savedLayouts[id];
            return (
              <div className="vuuExplorerLayouts-tileRow" key={id}>
                <InteractableCard
                  aria-label={`Open ${name}`}
                  className="vuuExplorerLayouts-tile"
                  onClick={() => void openNamedWorkspace(id)}
                >
                  {info ? <LayoutThumbnail info={info} /> : null}
                  <span className="vuuExplorerLayouts-tileText">
                    <Text>{name}</Text>
                    <Text color="secondary" styleAs="label">
                      {info ? `${tablesLabel(info.tableCount)} · ` : ""}
                      {savedWhen(updatedAt)}
                    </Text>
                  </span>
                </InteractableCard>
                <Menu>
                  <MenuTrigger>
                    <IconButton
                      appearance="transparent"
                      aria-label={`${name} menu`}
                      className="vuuExplorerLayouts-tileMenu"
                      icon="more-vert"
                      sentiment="neutral"
                    />
                  </MenuTrigger>
                  <MenuPanel>
                    <MenuItem
                      onClick={() => setAction({ id, name, type: "rename" })}
                    >
                      Rename
                    </MenuItem>
                    <MenuItem
                      onClick={() => setAction({ id, name, type: "delete" })}
                    >
                      Delete
                    </MenuItem>
                  </MenuPanel>
                </Menu>
              </div>
            );
          })}
        </section>
      ))}
      <Text color="secondary" styleAs="label">
        Open a layout to add it as a new workspace tab.
      </Text>
      {action?.type === "rename" ? (
        <EditLayoutDialog
          id={action.id}
          info={savedLayouts[action.id]}
          name={action.name}
          onClose={closeAction}
        />
      ) : action?.type === "delete" ? (
        <DeleteLayoutDialog
          id={action.id}
          name={action.name}
          onClose={closeAction}
        />
      ) : null}
    </div>
  );
};
