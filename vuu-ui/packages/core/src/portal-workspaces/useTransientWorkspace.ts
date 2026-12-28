import type {
  GridComponentRendererRegistry,
  GridComponentSettingsRegistry,
} from "@vuu-ui/grid-layout";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  emptyWorkspaceSnapshot,
  MemoryWorkspacePersistenceService,
  useWorkspace,
  WorkspaceController,
  type WorkspaceSnapshotV1,
} from "@vuu-ui/core/workspace";

export interface TransientWorkspaceOptions {
  /** Defaults to the renderers of the enclosing `WorkspaceProvider`. */
  componentRenderers?: GridComponentRendererRegistry;
  name: string;
  /** Defaults to the codecs of the enclosing `WorkspaceProvider`. */
  settingsCodecs?: GridComponentSettingsRegistry;
  /** The initial layout. Default: an empty workspace. */
  snapshot?: WorkspaceSnapshotV1;
}

export interface TransientWorkspace {
  /** Render with `PortalWorkspaceGrid`, keyed by its `instanceId`. */
  readonly controller: WorkspaceController;
  /** True once the user has edited the layout. */
  readonly edited: boolean;
  /** Discards the layout, back to the initial snapshot. */
  readonly reset: () => void;
  /** The latest layout and component state. */
  readonly snapshot: WorkspaceSnapshotV1;
}

let transientInstanceCount = 0;

/**
 * A workspace that is kept in memory only: it is not in the user's
 * workspace list, and is lost when the page is left, unless it is saved,
 * e.g. with `createWorkspace(name, snapshot)`. Uses the component registries
 * of the enclosing `WorkspaceProvider`, unless given.
 */
export const useTransientWorkspace = ({
  componentRenderers,
  name,
  settingsCodecs,
  snapshot: initialSnapshot = emptyWorkspaceSnapshot,
}: TransientWorkspaceOptions): TransientWorkspace => {
  const workspace = useWorkspace();
  const renderers = componentRenderers ?? workspace.componentRenderers;
  const codecs = settingsCodecs ?? workspace.settingsCodecs;
  if (!renderers || !codecs) {
    throw Error(
      "useTransientWorkspace requires component renderers and settings codecs, from a WorkspaceProvider or as options",
    );
  }
  const [generation, setGeneration] = useState(0);
  const [state, setState] = useState<{
    edited: boolean;
    generation: number;
    snapshot: WorkspaceSnapshotV1;
  }>({ edited: false, generation: 0, snapshot: initialSnapshot });
  const nameRef = useRef(name);
  nameRef.current = name;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new controller per generation only
  const controller = useMemo(
    () =>
      new WorkspaceController({
        instanceId: `transient-${++transientInstanceCount}`,
        name: nameRef.current,
        onEdit: (snapshot) => setState({ edited: true, generation, snapshot }),
        onError: (error) =>
          console.warn("[TransientWorkspace] save failed", error),
        renderers,
        service: new MemoryWorkspacePersistenceService(),
        settingsCodecs: codecs,
        snapshot: initialSnapshot,
      }),
    [generation, renderers, codecs],
  );

  const reset = useCallback(() => {
    setGeneration((value) => value + 1);
  }, []);

  const current = state.generation === generation;
  return {
    controller,
    edited: current && state.edited,
    reset,
    snapshot: current ? state.snapshot : initialSnapshot,
  };
};
