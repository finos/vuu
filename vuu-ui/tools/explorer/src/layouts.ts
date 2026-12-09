import type { JsonValue } from "@vuu-ui/grid-layout";
import { type WorkspaceSnapshotV1, useWorkspace } from "@vuu-ui/workspace";
import { useCallback, useEffect } from "react";
import { VUU_TABLE_COMPONENT_TYPE } from "./VuuTablePanel";

/** Application setting holding what My Layouts shows for each saved layout. */
export const SAVED_LAYOUTS_SETTING = "explorer-saved-layouts";

export interface LayoutPanelOutline {
  readonly column: string;
  readonly label: string;
  readonly row: string;
}

/** The group and outline of a saved layout, keyed by its workspace id. */
export interface SavedLayoutInfo {
  readonly columns: number;
  readonly group: string;
  readonly panels: readonly LayoutPanelOutline[];
  readonly rows: number;
  readonly tableCount: number;
}

export type SavedLayouts = Readonly<Record<string, SavedLayoutInfo>>;

const span = ({ span, start }: { span: number; start: number }) =>
  `${start} / span ${span}`;

/**
 * The panels of a workspace, as grid areas with the table each shows. Of a
 * stack of panels, only the selected one is included; empty drop targets
 * are left out.
 */
export const outlineLayout = (
  snapshot: WorkspaceSnapshotV1,
  group: string,
): SavedLayoutInfo => {
  const { components, layout } = snapshot.layout;
  const hiddenInStacks = new Set(
    layout.stacks.flatMap(({ itemIds, selectedItemId }) =>
      itemIds.filter((id) => id !== selectedItemId),
    ),
  );
  const tableOf = (id: string) => {
    const settings = components.find((c) => c.id === id)?.settings;
    return typeof settings === "object" &&
      settings !== null &&
      "table" in settings &&
      typeof settings.table === "string"
      ? settings.table
      : "";
  };
  return {
    columns: layout.columns.length,
    group,
    panels: layout.items
      .filter(
        ({ id }) =>
          !hiddenInStacks.has(id) && components.some((c) => c.id === id),
      )
      .map(({ column, id, row }) => ({
        column: span(column),
        label: tableOf(id),
        row: span(row),
      })),
    rows: layout.rows.length,
    tableCount: components.filter(
      ({ type }) => type === VUU_TABLE_COMPONENT_TYPE,
    ).length,
  };
};

const isSavedLayouts = (value: JsonValue | undefined): value is JsonValue =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const toSavedLayouts = (value: JsonValue | undefined): SavedLayouts =>
  isSavedLayouts(value) ? (value as unknown as SavedLayouts) : {};

const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: "numeric",
  month: "short",
});

/** "saved today", or the day it was saved, e.g. "3 Dec". */
export const savedWhen = (isoDate: string, now = new Date()) => {
  const date = new Date(isoDate);
  return date.toDateString() === now.toDateString()
    ? "saved today"
    : dayFormat.format(date);
};

/**
 * What My Layouts shows for each saved layout, and a setter that records or
 * (given undefined) removes the entry for one layout.
 */
export const useSavedLayouts = () => {
  const { getApplicationSetting, setApplicationSetting } = useWorkspace();
  const savedLayouts = toSavedLayouts(
    getApplicationSetting(SAVED_LAYOUTS_SETTING),
  );
  const setLayoutInfo = useCallback(
    (id: string, info: SavedLayoutInfo | undefined) => {
      const { [id]: _previous, ...others } = toSavedLayouts(
        getApplicationSetting(SAVED_LAYOUTS_SETTING),
      );
      return setApplicationSetting(
        SAVED_LAYOUTS_SETTING,
        (info ? { ...others, [id]: info } : others) as unknown as JsonValue,
      );
    },
    [getApplicationSetting, setApplicationSetting],
  );
  return { savedLayouts, setLayoutInfo };
};

const sameOutline = (a: SavedLayoutInfo, b: SavedLayoutInfo) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * Keeps the outline of each saved layout in step with the layout. Edits to
 * an open saved layout are saved to it, which updates its metadata; then the
 * outline is recomputed from the open workspace.
 */
export const useSyncLayoutOutlines = () => {
  const { controllers, namedWorkspaces } = useWorkspace();
  const { savedLayouts, setLayoutInfo } = useSavedLayouts();
  // biome-ignore lint/correctness/useExhaustiveDependencies: namedWorkspaces changes when an open saved layout is edited
  useEffect(() => {
    for (const { definitionId, snapshot } of controllers) {
      const info = definitionId ? savedLayouts[definitionId] : undefined;
      if (definitionId && info) {
        const outline = outlineLayout(snapshot, info.group);
        if (!sameOutline(outline, info)) {
          void setLayoutInfo(definitionId, outline);
        }
      }
    }
  }, [controllers, namedWorkspaces, savedLayouts, setLayoutInfo]);
};
