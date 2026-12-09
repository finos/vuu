import {
  type GridItemId,
  type GridLayoutCommands,
  type TypedComponentTemplate,
  useGridLayoutCommands,
} from "@vuu-ui/grid-layout";
import { createContext, useContext, useEffect } from "react";

/** Registry key of the start screen's grid, shown when no workspace is open. */
export const EMPTY_WORKSPACE_GRID = "empty-workspace";

/**
 * The commands of each mounted workspace grid, by workspace instance id (or
 * EMPTY_WORKSPACE_GRID), so components outside the grids can add to them.
 */
export class WorkspaceGridCommandsRegistry {
  readonly #commands = new Map<string, GridLayoutCommands>();

  get = (key: string) => this.#commands.get(key);

  register = (key: string, commands: GridLayoutCommands) => {
    this.#commands.set(key, commands);
    return () => {
      if (this.#commands.get(key) === commands) {
        this.#commands.delete(key);
      }
    };
  };
}

export const WorkspaceGridCommandsContext = createContext<
  WorkspaceGridCommandsRegistry | undefined
>(undefined);

/**
 * Registers the commands of the GridLayout in the enclosing
 * GridLayoutProvider under `registryKey`.
 */
export const RegisterWorkspaceGridCommands = ({
  registryKey,
}: {
  registryKey: string;
}) => {
  const registry = useContext(WorkspaceGridCommandsContext);
  const commands = useGridLayoutCommands();
  useEffect(
    () =>
      commands && registry
        ? registry.register(registryKey, commands)
        : undefined,
    [commands, registry, registryKey],
  );
  return null;
};

/**
 * Inserts a component rendered from template into the first empty cell of
 * the grid, otherwise to the right of its last item. A maximized item is
 * restored first.
 */
export const insertIntoGrid = (
  commands: GridLayoutCommands,
  template: TypedComponentTemplate,
): GridItemId => {
  if (commands.getMaximizedId() !== undefined) {
    commands.restore();
  }
  const [placeholderId] = commands.getPlaceholderIds();
  if (placeholderId !== undefined) {
    return commands.insertTemplate(template, {
      kind: "replace",
      targetId: placeholderId,
    });
  }
  const lastId = commands.getContentItemIds().at(-1);
  if (lastId === undefined) {
    throw Error("[insertIntoGrid] the grid has no item to add to");
  }
  return commands.insertTemplate(template, {
    kind: "split",
    position: "east",
    targetId: lastId,
  });
};
