import {
  createContext,
  type DragEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  GridComponentRendererRegistry,
  GridComponentSettingsInput,
  GridComponentSettingsRegistry,
} from "./GridComponentSettings";
import {
  decodeGridLayoutDocument,
  encodeGridLayoutDocument,
  immutableGridLayoutDocument,
  type GridLayoutDocument,
  GridLayoutDocumentCodecError,
  type GridLayoutDocumentError,
} from "./GridLayoutDocument";
import {
  createLegacyGridLayoutReader,
  type LegacyDeserializedGridLayout,
  type LegacySerializedComponentMap,
  type SerializedGridLayout,
} from "./GridLayoutLegacyCompatibility";
import type { GridSnapshot } from "./GridSnapshot";
import { gridSnapshotToGridLayoutDescriptor } from "./grid-snapshot-adapters";
import { GridLayoutItem } from "./GridLayoutItem";
import {
  TemplateDragSession,
  TemplateDragSessionContext,
  useTemplateDragSession,
} from "./drag-drop-next/TemplateDragSession";
import type { ComponentTemplate } from "./GridLayoutContext";
import { isTypedComponentTemplate } from "./GridLayoutContext";
import type { GridCommittedTransition } from "./GridController";
import { GridHistory } from "./GridHistory";
import {
  type GridLayoutCommands,
  GridLayoutCommandsRegistry,
} from "./GridLayoutCommands";

type GridLayoutOptions = {
  newChildItem: {
    header: boolean;
  };
};

/** @deprecated Use GridLayoutDocument component records. */
export type SerializedComponentMap = LegacySerializedComponentMap;
/** @deprecated Use a decoded GridLayoutDocument. */
export type DeserializedGridLayout = LegacyDeserializedGridLayout;
export type { SerializedGridLayout } from "./GridLayoutLegacyCompatibility";

interface GridLayoutProviderContext {
  commandsRegistry?: GridLayoutCommandsRegistry;
  /**
   * Returns a 'deserialized' copy of a grid layout. Deserialized means the
   * child gridItems have already been reconstituted as React Elements
   */
  getSavedGrid?: (id: string) => LegacyDeserializedGridLayout | undefined;
  /** Shared by every GridLayout within the provider. */
  history?: GridHistory;
  options?: GridLayoutOptions;
  /**
   * `historyItemIds` are the ids of the grid's items that undo or redo can
   * restore, see GridHistory.getItemIds.
   */
  onCommittedSnapshot?: (
    transition: GridCommittedTransition,
    placeholderIds: readonly string[],
    historyItemIds: ReadonlySet<string>,
  ) => void;
  releaseTemplateComponent?: (id: string) => void;
  /** Renders a component from its current settings. */
  renderComponent?: (id: string) => ReactElement | undefined;
  updateComponentSettings?: GridComponentSettingsUpdater;
  renderTemplateComponent?: (
    template: ComponentTemplate,
    id: string,
  ) => ReactElement | undefined;
}

/**
 * Replaces the persisted settings of a rendered component. Returns false if
 * the component is unknown or the settings can't be encoded.
 */
export type GridComponentSettingsUpdater = (
  componentId: string,
  settings: unknown,
) => boolean;

const GridLayoutProviderContext = createContext<GridLayoutProviderContext>({});

/**
 * Renders a component from the settings it has when it mounts. While it stays
 * mounted, saving settings does not re-render it, a new `element` does.
 */
const GridComponent = ({
  element,
  id,
}: {
  element: ReactElement;
  id: string;
}) => {
  const { renderComponent } = useContext(GridLayoutProviderContext);
  const [mounted] = useState(() => ({
    current: renderComponent?.(id) ?? element,
    element,
  }));
  return element === mounted.element ? mounted.current : element;
};

export type GridLayoutDragEndHandler = (
  evt: DragEvent<HTMLElement>,
  dropped: boolean,
) => void;

export interface GridLayoutProviderProps {
  children: ReactNode;
  componentRenderers?: GridComponentRendererRegistry;
  componentSettings?: readonly GridComponentSettingsInput[];
  document?: unknown;
  documentController?: GridLayoutDocumentController;
  /**
   * The most undo steps kept, see `useGridLayoutHistory`. A provider nested
   * within another shares the outer provider's history and ignores this.
   */
  historyLimit?: number;
  onDocumentChange?: GridLayoutDocumentChangeHandler;
  onDocumentError?: (error: GridLayoutDocumentError) => void;
  options?: GridLayoutOptions;
  settingsCodecs?: GridComponentSettingsRegistry;
  /**
   * Read-only compatibility input. Changes are never written to this shape.
   *
   * @deprecated Use document with settingsCodecs and componentRenderers.
   */
  serializedLayout?: SerializedGridLayout;
}

export interface GridLayoutDocumentChange {
  readonly document: GridLayoutDocument;
  /**
   * `settings` when only the settings of a component changed, see
   * `useGridComponentSettingsUpdater`.
   */
  readonly kind: GridCommittedTransition["kind"] | "settings";
  readonly removedComponentInstanceIds: readonly string[];
  readonly revision: number;
}

export type GridLayoutDocumentChangeHandler = (
  document: GridLayoutDocument,
  change: GridLayoutDocumentChange,
) => void;

export type GridLayoutDocumentStoreListener = () => void;

export class GridLayoutDocumentController {
  #change: GridLayoutDocumentChange | undefined;
  #document: GridLayoutDocument | undefined;
  readonly #listeners = new Set<GridLayoutDocumentStoreListener>();

  constructor(document?: GridLayoutDocument) {
    this.#document = document
      ? immutableGridLayoutDocument(document)
      : undefined;
  }

  getSnapshot = () => this.#document;

  getChange = () => this.#change;

  subscribe = (listener: GridLayoutDocumentStoreListener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  replace(document: GridLayoutDocument | undefined): void {
    const immutableDocument = document
      ? immutableGridLayoutDocument(document)
      : undefined;
    if (this.#document === document) {
      return;
    }
    this.#document = immutableDocument;
    this.#change = undefined;
    this.#notify();
  }

  publish(change: GridLayoutDocumentChange): void {
    this.#document = change.document;
    this.#change = change;
    this.#notify();
  }

  #notify() {
    for (const listener of [...this.#listeners]) {
      if (this.#listeners.has(listener)) {
        listener();
      }
    }
  }
}

interface ResolvedGridLayoutDocument {
  readonly componentById: ReadonlyMap<string, ReactElement>;
  readonly decodedSettings: readonly GridComponentSettingsInput[];
  readonly document: GridLayoutDocument;
  readonly layout: ReturnType<typeof gridSnapshotToGridLayoutDescriptor>;
  readonly placeholderIds: readonly string[];
  readonly snapshot: GridSnapshot;
}

type DocumentResolution =
  | {
      readonly ok: true;
      readonly value: ResolvedGridLayoutDocument | undefined;
    }
  | { readonly error: GridLayoutDocumentError; readonly ok: false };

const resolveDocument = (
  document: unknown,
  settingsCodecs: GridComponentSettingsRegistry | undefined,
  componentRenderers: GridComponentRendererRegistry | undefined,
): DocumentResolution => {
  if (document === undefined) {
    return { ok: true, value: undefined };
  }
  if (!settingsCodecs || !componentRenderers) {
    return {
      error: {
        code: "INVALID_DOCUMENT",
        message:
          "GridLayoutProvider document requires settingsCodecs and componentRenderers",
        path: "$",
      },
      ok: false,
    };
  }
  const decoded = decodeGridLayoutDocument(document, settingsCodecs);
  if (!decoded.ok) {
    return decoded;
  }
  const componentById = new Map<string, ReactElement>();
  for (let index = 0; index < decoded.value.components.length; index += 1) {
    const component = decoded.value.components[index];
    try {
      componentById.set(
        component.id,
        <GridComponent
          element={componentRenderers.render(component)}
          id={component.id}
        />,
      );
    } catch (cause) {
      return {
        error: {
          code: "COMPONENT_RENDERER_ERROR",
          message:
            cause instanceof Error
              ? cause.message
              : `Unable to render component "${component.id}"`,
          path: `$.components[${index}]`,
        },
        ok: false,
      };
    }
  }
  return {
    ok: true,
    value: {
      componentById,
      decodedSettings: decoded.value.components.map(
        ({ id, settings, type }) => ({ id, settings, type }),
      ),
      layout: gridSnapshotToGridLayoutDescriptor(decoded.value.snapshot),
      document: decoded.value.document,
      placeholderIds: [...decoded.value.document.layout.placeholderIds],
      snapshot: decoded.value.snapshot,
    },
  };
};

export const GridLayoutProvider = (
  props: GridLayoutProviderProps,
): ReactElement => {
  const {
    children,
    componentRenderers,
    componentSettings,
    document,
    documentController,
    historyLimit,
    onDocumentChange,
    onDocumentError,
    serializedLayout,
    settingsCodecs,
    options,
  } = props;
  const inheritedTemplateDragSession = useTemplateDragSession();
  const localTemplateDragSession = useMemo(() => new TemplateDragSession(), []);
  const templateDragSession =
    inheritedTemplateDragSession ?? localTemplateDragSession;
  const runtimeComponentSettings = useRef(
    new Map<string, GridComponentSettingsInput>(),
  );
  const templateComponentIds = useRef(new Set<string>());
  /**
   * Settings of removed components that undo or redo can restore, with the
   * grid and item that hosted them.
   */
  const retiredComponentSettings = useRef(
    new Map<
      string,
      {
        gridId: string;
        itemId: string;
        settings: GridComponentSettingsInput;
        template: boolean;
      }
    >(),
  );
  const inheritedHistory = useContext(GridLayoutProviderContext).history;
  const localHistory = useMemo(
    () => new GridHistory({ limit: historyLimit }),
    [historyLimit],
  );
  const history = inheritedHistory ?? localHistory;
  const lastDocument = useRef<
    { document: GridLayoutDocument; revision: number } | undefined
  >(undefined);
  const documentResolution = useMemo(
    () => resolveDocument(document, settingsCodecs, componentRenderers),
    [componentRenderers, document, settingsCodecs],
  );
  const [decodedDocument, setDecodedDocument] = useState<
    ResolvedGridLayoutDocument | undefined
  >(() => (documentResolution.ok ? documentResolution.value : undefined));
  const reportedError = useRef<DocumentResolution | undefined>(undefined);
  useEffect(() => {
    if (documentResolution.ok) {
      setDecodedDocument(documentResolution.value);
      const nextSettings = new Map(
        (
          componentSettings ??
          documentResolution.value?.decodedSettings ??
          []
        ).map((component) => [component.id, component]),
      );
      for (const componentId of templateComponentIds.current) {
        const runtimeSettings =
          runtimeComponentSettings.current.get(componentId);
        if (runtimeSettings) {
          nextSettings.set(componentId, runtimeSettings);
        }
      }
      runtimeComponentSettings.current = nextSettings;
      if (documentResolution.value) {
        lastDocument.current = {
          document: documentResolution.value.document,
          revision: documentResolution.value.snapshot.revision,
        };
      }
      if (
        documentController &&
        documentResolution.value &&
        documentController.getSnapshot() === undefined
      ) {
        documentController.replace(documentResolution.value.document);
      }
    }
  }, [componentSettings, documentController, documentResolution]);
  // Separate from the effect above, so that a new onDocumentError doesn't
  // reset saved settings to those of the document.
  useEffect(() => {
    if (documentResolution.ok) {
      reportedError.current = undefined;
    } else if (
      reportedError.current !== documentResolution &&
      onDocumentError
    ) {
      reportedError.current = documentResolution;
      onDocumentError(documentResolution.error);
    } else if (!onDocumentError) {
      throw new GridLayoutDocumentCodecError(documentResolution.error);
    }
  }, [documentResolution, onDocumentError]);
  const legacyReader = useMemo(() => {
    return serializedLayout
      ? createLegacyGridLayoutReader(serializedLayout)
      : undefined;
  }, [serializedLayout]);

  const getSavedGrid = useCallback(
    (id: string): LegacyDeserializedGridLayout | undefined => {
      if (decodedDocument?.snapshot.gridId === id) {
        return {
          components: Object.fromEntries(
            decodedDocument.snapshot.items.flatMap((item) => {
              const {
                column,
                componentInstanceId,
                dropTarget,
                id: itemId,
                row,
                ...metadata
              } = item;
              const component = decodedDocument.componentById.get(
                componentInstanceId ?? itemId,
              );
              return component
                ? [
                    [
                      itemId,
                      <GridLayoutItem
                        {...metadata}
                        data-drop-target={dropTarget}
                        id={itemId}
                        key={itemId}
                        style={{
                          gridArea: `${row.start}/${column.start}/${row.start + row.span}/${column.start + column.span}`,
                        }}
                      >
                        {component}
                      </GridLayoutItem>,
                    ] as const,
                  ]
                : [];
            }),
          ),
          id,
          layout: decodedDocument.layout,
          placeholderIds: decodedDocument.placeholderIds,
        };
      }
      return legacyReader?.getSavedGrid(id);
    },
    [decodedDocument, legacyReader],
  );

  const renderTemplateComponent = useCallback(
    (template: ComponentTemplate, id: string): ReactElement | undefined => {
      if (!isTypedComponentTemplate(template)) {
        return undefined;
      }
      if (!settingsCodecs || !componentRenderers) {
        throw new Error(
          "Typed component templates require settingsCodecs and componentRenderers",
        );
      }
      const decoded = settingsCodecs.decode({ id, ...template.component });
      if (!decoded.ok) {
        throw new GridLayoutDocumentCodecError({
          code: "COMPONENT_SETTINGS_ERROR",
          componentError: decoded.error,
          message: decoded.error.message,
          path: "$.component",
          version: decoded.error.version,
        });
      }
      runtimeComponentSettings.current.set(id, {
        id,
        settings: decoded.value.settings,
        type: decoded.value.type,
      });
      templateComponentIds.current.add(id);
      return (
        <GridComponent
          element={componentRenderers.render(decoded.value)}
          id={id}
        />
      );
    },
    [componentRenderers, settingsCodecs],
  );
  const renderComponent = useCallback(
    (id: string): ReactElement | undefined => {
      const component = runtimeComponentSettings.current.get(id);
      return component && componentRenderers?.render(component);
    },
    [componentRenderers],
  );
  const releaseTemplateComponent = useCallback((id: string) => {
    runtimeComponentSettings.current.delete(id);
    templateComponentIds.current.delete(id);
  }, []);

  const commandsRegistry = useMemo(() => new GridLayoutCommandsRegistry(), []);

  const onCommittedSnapshot = useCallback(
    (
      transition: GridCommittedTransition,
      placeholderIds: readonly string[],
      historyItemIds: ReadonlySet<string>,
    ) => {
      if (!onDocumentChange && !documentController) {
        return;
      }
      if (!settingsCodecs) {
        const error: GridLayoutDocumentError = {
          code: "INVALID_DOCUMENT",
          message: "onDocumentChange requires a GridComponentSettingsRegistry",
          path: "$.components",
        };
        if (onDocumentError) {
          onDocumentError(error);
          return;
        }
        throw new GridLayoutDocumentCodecError(error);
      }
      const { previous, snapshot } = transition;
      for (const { componentInstanceId, id: itemId } of snapshot.items) {
        const componentId = componentInstanceId ?? itemId;
        const retired = retiredComponentSettings.current.get(componentId);
        if (retired) {
          retiredComponentSettings.current.delete(componentId);
          if (!runtimeComponentSettings.current.has(componentId)) {
            runtimeComponentSettings.current.set(componentId, retired.settings);
            if (retired.template) {
              templateComponentIds.current.add(componentId);
            }
          }
        }
      }
      const availableSettings = [...runtimeComponentSettings.current.values()];
      const referencedComponentIds = new Set(
        snapshot.items.map(
          ({ componentInstanceId, id }) => componentInstanceId ?? id,
        ),
      );
      const settings = availableSettings.filter(({ id }) =>
        referencedComponentIds.has(id),
      );
      const encoded = encodeGridLayoutDocument(snapshot, settingsCodecs, {
        componentSettings: settings,
        placeholderIds,
      });
      if (encoded.ok) {
        const currentComponentIds = new Set(
          snapshot.items.map(
            ({ componentInstanceId, id }) => componentInstanceId ?? id,
          ),
        );
        const removedComponentInstanceIds = previous.items
          .map(({ componentInstanceId, id }) => componentInstanceId ?? id)
          .filter(
            (componentId) =>
              !currentComponentIds.has(componentId) &&
              runtimeComponentSettings.current.has(componentId),
          );
        const change: GridLayoutDocumentChange = {
          document: encoded.value,
          kind: transition.kind,
          removedComponentInstanceIds,
          revision: snapshot.revision,
        };
        lastDocument.current = {
          document: encoded.value,
          revision: snapshot.revision,
        };
        documentController?.publish(change);
        onDocumentChange?.(encoded.value, change);
        const removedItemIds = new Map(
          previous.items.map(({ componentInstanceId, id }) => [
            componentInstanceId ?? id,
            id,
          ]),
        );
        for (const componentId of removedComponentInstanceIds) {
          const settings = runtimeComponentSettings.current.get(componentId);
          const itemId = removedItemIds.get(componentId);
          if (settings && itemId !== undefined) {
            retiredComponentSettings.current.set(componentId, {
              gridId: snapshot.gridId,
              itemId,
              settings,
              template: templateComponentIds.current.has(componentId),
            });
          }
          runtimeComponentSettings.current.delete(componentId);
          templateComponentIds.current.delete(componentId);
        }
      } else if (onDocumentError) {
        onDocumentError(encoded.error);
      } else {
        throw new GridLayoutDocumentCodecError(encoded.error);
      }
      for (const [componentId, retired] of retiredComponentSettings.current) {
        if (
          retired.gridId === snapshot.gridId &&
          !historyItemIds.has(retired.itemId)
        ) {
          retiredComponentSettings.current.delete(componentId);
        }
      }
    },
    [documentController, onDocumentChange, onDocumentError, settingsCodecs],
  );

  const updateComponentSettings = useCallback<GridComponentSettingsUpdater>(
    (componentId, settings) => {
      const current = runtimeComponentSettings.current.get(componentId);
      if (!current || !settingsCodecs) {
        return false;
      }
      const next: GridComponentSettingsInput = {
        id: componentId,
        settings,
        type: current.type,
      };
      const encoded = settingsCodecs.encode(next);
      if (!encoded.ok) {
        onDocumentError?.({
          code: "COMPONENT_SETTINGS_ERROR",
          componentError: encoded.error,
          message: encoded.error.message,
          path: "$.components",
          version: encoded.error.version,
        });
        return false;
      }
      runtimeComponentSettings.current.set(componentId, next);
      const last = lastDocument.current;
      const index =
        last?.document.components.findIndex(({ id }) => id === componentId) ??
        -1;
      if (!last || index === -1) {
        // Not yet committed, the settings are included in the next commit.
        return true;
      }
      const components = [...last.document.components];
      components[index] = encoded.value;
      const document = immutableGridLayoutDocument({
        ...last.document,
        components,
      });
      lastDocument.current = { document, revision: last.revision };
      if (onDocumentChange || documentController) {
        const change: GridLayoutDocumentChange = {
          document,
          kind: "settings",
          removedComponentInstanceIds: [],
          revision: last.revision,
        };
        documentController?.publish(change);
        onDocumentChange?.(document, change);
      }
      return true;
    },
    [documentController, onDocumentChange, onDocumentError, settingsCodecs],
  );

  return (
    <TemplateDragSessionContext.Provider value={templateDragSession}>
      <GridLayoutProviderContext.Provider
        value={{
          commandsRegistry,
          getSavedGrid,
          history,
          onCommittedSnapshot,
          options,
          releaseTemplateComponent,
          renderComponent,
          renderTemplateComponent,
          updateComponentSettings,
        }}
      >
        {document !== undefined && decodedDocument === undefined
          ? null
          : children}
      </GridLayoutProviderContext.Provider>
    </TemplateDragSessionContext.Provider>
  );
};

export const useGridChangeHandler = () => {
  const {
    history,
    onCommittedSnapshot,
    releaseTemplateComponent,
    renderTemplateComponent,
  } = useContext(GridLayoutProviderContext);
  return {
    history,
    onCommittedSnapshot,
    releaseTemplateComponent,
    renderTemplateComponent,
  };
};

/** @internal used by useGridLayout to register its commands. */
export const useGridLayoutCommandsRegistry = () =>
  useContext(GridLayoutProviderContext).commandsRegistry;

const NO_COMMANDS_VERSION = () => 0;
const NO_SUBSCRIPTION = () => () => undefined;

/**
 * The commands of a GridLayout mounted within the nearest GridLayoutProvider.
 * Without a gridId, the first mounted GridLayout. Undefined until the
 * GridLayout has mounted, or outside a GridLayoutProvider.
 */
export const useGridLayoutCommands = (
  gridId?: string,
): GridLayoutCommands | undefined => {
  const registry = useGridLayoutCommandsRegistry();
  useSyncExternalStore(
    registry?.subscribe ?? NO_SUBSCRIPTION,
    registry?.getVersion ?? NO_COMMANDS_VERSION,
    registry?.getVersion ?? NO_COMMANDS_VERSION,
  );
  return registry?.get(gridId);
};

export interface GridLayoutHistory {
  canRedo: boolean;
  canUndo: boolean;
  /** Reapplies the last undone change. Returns false if there is none. */
  redo: () => boolean;
  /** Reverts the last change to any GridLayout within the provider. */
  undo: () => boolean;
}

const NO_HISTORY: GridLayoutHistory = {
  canRedo: false,
  canUndo: false,
  redo: () => false,
  undo: () => false,
};

const NO_HISTORY_STATE = () => 0;

/**
 * Undo and redo for the layouts within the nearest GridLayoutProvider, e.g.
 * for toolbar buttons. Outside a GridLayoutProvider nothing can be undone.
 */
export const useGridLayoutHistory = (): GridLayoutHistory => {
  const { history } = useContext(GridLayoutProviderContext);
  const state = useSyncExternalStore(
    history?.subscribe ?? NO_SUBSCRIPTION,
    history
      ? () => (history.canUndo() ? 1 : 0) + (history.canRedo() ? 2 : 0)
      : NO_HISTORY_STATE,
  );
  const undo = useCallback(() => history?.undo() ?? false, [history]);
  const redo = useCallback(() => history?.redo() ?? false, [history]);
  return useMemo(
    () =>
      history
        ? { canRedo: (state & 2) !== 0, canUndo: (state & 1) !== 0, redo, undo }
        : NO_HISTORY,
    [history, redo, state, undo],
  );
};

const NO_SETTINGS_UPDATE: GridComponentSettingsUpdater = () => false;

/**
 * Lets a component rendered from a GridComponentRendererRegistry replace its
 * own persisted settings, e.g. to save column configuration. The change is
 * published as a GridLayoutDocumentChange of kind `settings`. Outside a
 * GridLayoutProvider the updater does nothing and returns false.
 */
export const useGridComponentSettingsUpdater =
  (): GridComponentSettingsUpdater =>
    useContext(GridLayoutProviderContext).updateComponentSettings ??
    NO_SETTINGS_UPDATE;

export const useSavedGrid = () => {
  const { getSavedGrid } = useContext(GridLayoutProviderContext);
  return getSavedGrid;
};

export const useGridLayoutOptions = () => {
  const { options } = useContext(GridLayoutProviderContext);
  return options;
};
