import {
  type GridLayoutDropPosition,
  isGridLayoutSplitDirection,
  uuid,
} from "@vuu-ui/vuu-utils";
import { asReactElements, isSimpleStateValue } from "@vuu-ui/vuu-utils/react";
import {
  type ReactElement,
  type ReactNode,
  type RefCallback,
  type SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  DragContextCancelTabDragHandler,
  DragContextDetachTabHandler,
  DragContextDropHandler,
} from "./drag-drop-next/DragContextNext";
import { layoutFromJson } from "./layoutFromJson";
import {
  getActiveIndex,
  getGridArea,
  getSharedGridPosition,
} from "./grid-layout-utils";
import {
  type GridLayoutDispatch,
  type GridLayoutDockHandler,
  type GridLayoutDropHandler,
  sourceIsComponent,
  sourceIsTabbedComponent,
  sourceIsTemplate,
  isTypedComponentTemplate,
  type ComponentTemplate,
  type TemplateSource,
} from "./GridLayoutContext";
import type {
  GridLayoutCommands,
  GridTemplatePlacement,
} from "./GridLayoutCommands";
import {
  GridLayoutItem,
  type GridLayoutItemProps,
  isGridLayoutItem,
} from "./GridLayoutItem";
import { GridLayoutModel } from "./GridLayoutModel";
import {
  type GridLayoutDragEndHandler,
  useGridChangeHandler,
  useGridLayoutCommandsRegistry,
  useGridLayoutOptions,
  useSavedGrid,
} from "./GridLayoutProvider";
import {
  type GridColumnsAndRows,
  type GridLayoutChangeHandler,
  type GridLayoutDescriptor,
  GridModel,
  GridModelChildItem,
  type ISplitter,
  isStackedItem,
} from "./GridModel";
import {
  addChildToStackedGridItem,
  getGridItemChild,
} from "./react-element-utils";
import type { GridLayoutDragStartHandler } from "./useDraggable";
import type { LayoutJSON } from "./componentToJson";
import {
  GridCommandExecutionError,
  LegacyGridCommandExecutor,
  throwForGridCommandFailure,
} from "./GridCommand";
import { GridController } from "./GridController";
import { GridHistory } from "./GridHistory";
import type { GridSnapshot } from "./GridSnapshot";
import {
  GridDragCoordinator,
  type GridDropIntent,
} from "./GridDragCoordinator";
import { gridSnapshotToGridLayoutDescriptor } from "./grid-snapshot-adapters";
import { isGridLayoutStackedItem } from "./GridLayoutStackedtem";
import { useGridControllerSnapshot } from "./useGridControllerSnapshot";
import {
  type GridMaximizedChangeHandler,
  useGridMaximize,
} from "./useGridMaximize";

export type GridLayoutHookProps = {
  children: ReactNode;
  id: string;
  colsAndRows?: GridColumnsAndRows;
  onChange?: GridLayoutChangeHandler;
  onMaximizedChange?: GridMaximizedChangeHandler;
};

type GridLayoutItemElements = Array<ReactElement<GridLayoutItemProps>>;

type NonContentGridItems = {
  placeholders: Array<{ id: string; snapshotId: string }>;
  splitters: ISplitter[];
  stackIds: string[];
};

/** True when the drag source is the grid item itemId, e.g. a dragged tab. */
const isDragOfItem = (
  dragSource: Parameters<GridLayoutDropHandler>[1],
  itemId: string,
) =>
  sourceIsComponent(dragSource)
    ? dragSource.id === itemId
    : sourceIsTabbedComponent(dragSource)
      ? dragSource.tab.id === itemId
      : false;

/**
 * The drop intent of a drop position. An edge splits the target and the
 * header stacks with it. The centre replaces the target, or, when the target
 * is a member of a stack, replaces that member's tab.
 */
const getDropIntent = (
  position: GridLayoutDropPosition,
  targetGridItem?: GridModelChildItem,
): GridDropIntent | undefined => {
  if (isGridLayoutSplitDirection(position)) {
    return { kind: "split", position };
  } else if (position === "centre") {
    return targetGridItem && isStackedItem(targetGridItem)
      ? { kind: "replace-stack-member", stackId: targetGridItem.stackId }
      : { kind: "replace" };
  } else if (position === "header") {
    return { kind: "create-stack" };
  }
};

const layoutDescriptorFromChildren = (
  colsAndRows: GridColumnsAndRows,
  children: GridLayoutItemElements,
): GridLayoutDescriptor => {
  const stackTemplates = new Map(
    children
      .filter(isGridLayoutStackedItem)
      .map((element) => [element.props.id, element.props]),
  );
  return {
    ...colsAndRows,
    gridLayoutItems: Object.fromEntries(
      children.filter(isGridLayoutItem).map(({ props }) => {
        const {
          componentId,
          contentVisible,
          "data-drop-target": dropTarget,
          header,
          id,
          minHeight,
          minWidth,
          resizeable,
          stackId,
          style,
          title,
        } = props;
        const stackTemplate = stackId ? stackTemplates.get(stackId) : undefined;
        const gridArea = style?.gridArea ?? stackTemplate?.style?.gridArea;
        if (!gridArea) {
          throw Error(`[useGridLayout] GridLayoutItem #${id} has no gridArea`);
        }
        return [
          id,
          {
            componentId,
            contentVisible,
            dropTarget,
            gridArea,
            header,
            minHeight: minHeight ?? stackTemplate?.minHeight,
            minWidth: minWidth ?? stackTemplate?.minWidth,
            resizeable: resizeable ?? stackTemplate?.resizeable,
            stackId,
            title,
          },
        ];
      }),
    ),
  };
};

const assertNeverGridLayoutAction = (action: never): never => {
  throw new GridCommandExecutionError({
    code: "UNSUPPORTED_ACTION",
    message: `Unsupported GridLayoutAction: ${JSON.stringify(action)}`,
  });
};

/**
 * Create the GridModel and bind model changes to DOM changes.
 * The GridModel is constructed from a GridLayoutDescriptor, which may
 * have been passed explicitly or extracted from GridLayoutItems.
 *
 * Create the list of GridLayoutItem elements to be rendered.
 * The GridLayoutItem elements may be explicitly coded in JSX.
 */
/**
 * Keep children that were already rendered in their existing order and append
 * new ones. Grid placement comes from CSS grid-area, so DOM order carries no
 * meaning, but if React reorders sibling nodes it re-inserts them, which resets
 * the scroll position of any scrollable content without a scroll event.
 */
export const preserveChildOrder = (
  previous: GridLayoutItemElements,
  next: GridLayoutItemElements,
): GridLayoutItemElements => {
  const previousIndex = new Map(
    previous.map((child, index) => [child.props.id, index]),
  );
  return next
    .map((child, index) => ({ child, index }))
    .sort((a, b) => {
      const pa = previousIndex.get(a.child.props.id);
      const pb = previousIndex.get(b.child.props.id);
      if (pa !== undefined && pb !== undefined) return pa - pb;
      if (pa !== undefined) return -1;
      if (pb !== undefined) return 1;
      return a.index - b.index;
    })
    .map(({ child }) => child);
};

export const useGridLayout = ({
  children: childrenProp,
  id,
  colsAndRows,
  onChange,
  onMaximizedChange,
}: GridLayoutHookProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    history: providerHistory,
    onCommittedSnapshot,
    releaseTemplateComponent,
    renderTemplateComponent,
  } = useGridChangeHandler();
  const gridHistory = useMemo(
    () => providerHistory ?? new GridHistory(),
    [providerHistory],
  );
  const layoutOptions = useGridLayoutOptions();

  const getSavedGrid = useSavedGrid();

  /**
   * Construct the initial set of child elements and the GridLayoutDescriptor
   * which will be used to create the GridModel. We also save in state a copy
   * of the child elements as a map, keyed by id.
   */
  const [[children, layout, persistedPlaceholderIds], setInitialGrid] =
    useState<
      [
        GridLayoutItemElements,
        GridLayoutDescriptor,
        readonly string[] | undefined,
      ]
    >(() => {
      const savedGrid = getSavedGrid?.(id);
      if (savedGrid) {
        const { components: savedChildren, layout: savedLayout } = savedGrid;
        return [
          Object.values(savedChildren),
          savedLayout,
          savedGrid.placeholderIds,
        ];
      } else if (colsAndRows) {
        const reactElements = asReactElements(
          childrenProp,
        ) as GridLayoutItemElements;
        const layoutDescriptor = layoutDescriptorFromChildren(
          colsAndRows,
          reactElements,
        );

        return [reactElements, layoutDescriptor, undefined];
      } else {
        throw Error(
          "[useGridLayout] no saved grid details available and no layout provided. Either pass layout props or provide a layout using GridLayoutProvider",
        );
      }
    });

  // Note we initialise this ref with the initial children from props. We subsequently
  // only update it in response to manipulation of the GridLayout NOT in case of the
  // children prop changing.
  const [childElements, setChildElements] =
    useState<GridLayoutItemElements>(children);
  const childrenRef = useRef<GridLayoutItemElements>(childElements);
  const contentRegistryRef = useRef(
    new Map(children.map((element) => [element.props.id, element])),
  );
  /** Elements of removed items that undo or redo can restore. */
  const retainedContentRef = useRef(
    new Map<string, ReactElement<GridLayoutItemProps>>(),
  );
  const savedGridReaderRef = useRef(getSavedGrid);

  useEffect(() => {
    if (savedGridReaderRef.current === getSavedGrid) {
      return;
    }
    savedGridReaderRef.current = getSavedGrid;
    const savedGrid = getSavedGrid?.(id);
    if (savedGrid) {
      const nextChildren = Object.values(savedGrid.components);
      childrenRef.current = nextChildren;
      contentRegistryRef.current = new Map(
        nextChildren.map((element) => [element.props.id, element]),
      );
      setChildElements(nextChildren);
      setInitialGrid([
        nextChildren,
        savedGrid.layout,
        savedGrid.placeholderIds,
      ]);
    }
  }, [getSavedGrid, id]);

  const setChildren = useCallback(
    (
      newChildren:
        | GridLayoutItemElements
        | SetStateAction<GridLayoutItemElements>,
    ) => {
      const { current: prev } = childrenRef;
      childrenRef.current = isSimpleStateValue(newChildren)
        ? newChildren
        : newChildren(prev);

      const nextIds = new Set(
        childrenRef.current.map((element) => element.props.id),
      );
      for (const element of prev) {
        if (!nextIds.has(element.props.id)) {
          retainedContentRef.current.set(element.props.id, element);
        }
      }
      for (const id of nextIds) {
        retainedContentRef.current.delete(id);
      }

      contentRegistryRef.current = new Map(
        childrenRef.current.map((element) => [element.props.id, element]),
      );
      setChildElements(childrenRef.current);
    },
    [],
  );

  /**
   * Matches the item elements to a layout restored by undo or redo: elements
   * of items it doesn't have are retained, retained elements of items it has
   * are restored.
   */
  const restoreChildren = useCallback(
    ({ items }: GridSnapshot) => {
      const itemIds = new Set(items.map(({ id: itemId }) => itemId));
      const current = childrenRef.current;
      const currentIds = new Set(current.map(({ props }) => props.id));
      const kept = current.filter(
        (child) => !isGridLayoutItem(child) || itemIds.has(child.props.id),
      );
      const restored = items.flatMap(({ id: itemId }) => {
        const element = currentIds.has(itemId)
          ? undefined
          : retainedContentRef.current.get(itemId);
        return element ? [element] : [];
      });
      if (kept.length !== current.length || restored.length > 0) {
        setChildren(kept.concat(restored));
      }
    },
    [setChildren],
  );

  const [gridModel, gridLayoutModel, containerCallback] = useMemo(
    // TODO handling runtime change of cols, rows etc currently not supported
    () => {
      // console.log(
      //   `%c[useGridLayout#${id}] useMemo create the GridModel`,
      //   "color: green",
      // );
      const gridModel = new GridModel(id, layout);
      for (const placeholderId of persistedPlaceholderIds ?? []) {
        gridModel.getChildItem(placeholderId, true).type = "placeholder";
      }
      for (const [stackId, items] of gridModel.getStackedChildItems()) {
        if (gridModel.getChildItem(stackId) === undefined) {
          const { column, row } = getSharedGridPosition(items);
          const stackTemplate = children.find(
            (element) =>
              isGridLayoutStackedItem(element) && element.props.id === stackId,
          );
          // A layout restored from a document has no stack template. Members
          // share one grid area, so the first member supplies the metadata,
          // as it does in gridSnapshotToGridStackStates.
          const [firstMember] = items;
          gridModel.setTabState(stackId, items, getActiveIndex(items));
          gridModel.addChildItem(
            new GridModelChildItem({
              column,
              id: stackId,
              minHeight:
                stackTemplate?.props.minHeight ?? firstMember?.minHeight,
              minWidth: stackTemplate?.props.minWidth ?? firstMember?.minWidth,
              resizeable:
                stackTemplate?.props.resizeable ?? firstMember?.resizeable,
              row,
              type: "stacked-content",
            }),
          );
        }
      }
      if (persistedPlaceholderIds === undefined) {
        gridModel.createPlaceholders();
      }
      const gridLayoutModel = new GridLayoutModel(gridModel);
      const callbackRef: RefCallback<HTMLDivElement> = (el) => {
        if (el) {
          containerRef.current = el;
        }
      };

      return [gridModel, gridLayoutModel, callbackRef];
    },
    [children, id, layout, persistedPlaceholderIds],
  );
  const gridController = useMemo(
    () =>
      new GridController(
        gridModel,
        0,
        new LegacyGridCommandExecutor(gridModel, gridLayoutModel),
        { history: gridHistory },
      ),
    [gridHistory, gridLayoutModel, gridModel],
  );
  useEffect(
    () => () => gridHistory.clear(gridController),
    [gridController, gridHistory],
  );
  const snapshot = useGridControllerSnapshot(gridController);
  const {
    maximize,
    maximizedId,
    maximizedIdRef,
    refusedIds: maximizeRefusedIds,
    restore,
    setContentMaximizable,
    toggleMaximized,
  } = useGridMaximize({ gridSnapshot: snapshot, onMaximizedChange });
  const dragCoordinator = useMemo(
    () => new GridDragCoordinator(id, gridController),
    [gridController, id],
  );
  const provisionalTemplateRef = useRef<
    | {
        component: ReactElement;
        itemId: string;
        template: ComponentTemplate;
      }
    | undefined
  >(undefined);
  const pendingExistingDragRef = useRef<
    { id: number; ownerWindow: Window } | undefined
  >(undefined);
  const clearPendingExistingDrag = useCallback(() => {
    if (pendingExistingDragRef.current) {
      const { id, ownerWindow } = pendingExistingDragRef.current;
      ownerWindow.clearTimeout(id);
      pendingExistingDragRef.current = undefined;
    }
  }, []);
  const clearDragAppearance = useCallback(() => {
    containerRef.current?.classList.remove("vuuDragging");
  }, []);
  useEffect(
    () => () => {
      clearPendingExistingDrag();
      clearDragAppearance();
      dragCoordinator.dispose();
    },
    [clearDragAppearance, clearPendingExistingDrag, dragCoordinator],
  );
  const contentIds = useMemo(
    () =>
      new Set(
        childElements.filter(isGridLayoutItem).map(({ props: { id } }) => id),
      ),
    [childElements],
  );
  const stackTemplates = useMemo(
    () =>
      new Map(
        childElements
          .filter(isGridLayoutStackedItem)
          .map((element) => [element.props.id, element]),
      ),
    [childElements],
  );
  const renderedChildrenRef = useRef<GridLayoutItemElements>([]);
  const renderedChildren = preserveChildOrder(
    renderedChildrenRef.current,
    snapshot.items.flatMap(({ id: itemId }) => {
      const element = contentRegistryRef.current.get(itemId);
      return element ? [element] : [];
    }),
  );
  renderedChildrenRef.current = renderedChildren;
  const nonContentGridItems = useMemo<NonContentGridItems>(() => {
    const placeholderPreview =
      dragCoordinator.state.phase === "previewing" &&
      dragCoordinator.state.source.kind === "palette-template" &&
      dragCoordinator.state.target.intent.kind === "replace"
        ? {
            id: dragCoordinator.state.target.targetId,
            snapshotId: dragCoordinator.state.source.item.id,
          }
        : undefined;
    return {
      placeholders: snapshot.items
        .filter(({ id: itemId }) => !contentIds.has(itemId))
        .map(({ id: snapshotId }) =>
          placeholderPreview?.snapshotId === snapshotId
            ? placeholderPreview
            : { id: snapshotId, snapshotId },
        ),
      splitters: gridLayoutModel.createSplitters(),
      stackIds: snapshot.stacks.map(({ id: stackId }) => stackId),
    };
  }, [contentIds, dragCoordinator, gridLayoutModel, snapshot]);

  const saveGridLayout = useCallback<GridLayoutChangeHandler>(
    (id, gridLayout) => {
      onChange?.(id, gridLayout);
    },
    [onChange],
  );

  const handleDragStart = useCallback<GridLayoutDragStartHandler>(
    (evt, options) => {
      if (options.type === "text/plain") {
        clearPendingExistingDrag();
        const ownerWindow = evt.currentTarget.ownerDocument.defaultView;
        if (ownerWindow) {
          const timeoutId = ownerWindow.setTimeout(() => {
            pendingExistingDragRef.current = undefined;
            const result = dragCoordinator.begin({
              itemId: options.id,
              kind: "existing-item",
              sourceGridId: id,
            });
            if (!result.ok) {
              throw Error(result.error.message);
            }
          });
          pendingExistingDragRef.current = { id: timeoutId, ownerWindow };
        }
      }
    },
    [clearPendingExistingDrag, dragCoordinator, id],
  );

  const handleCancelDrag = useCallback(() => {
    clearPendingExistingDrag();
    clearDragAppearance();
    if (
      dragCoordinator.state.phase === "dragging" ||
      dragCoordinator.state.phase === "previewing"
    ) {
      const result = dragCoordinator.cancel();
      if (!result.ok) {
        throw Error(result.error.message);
      }
    }
    if (provisionalTemplateRef.current) {
      releaseTemplateComponent?.(provisionalTemplateRef.current.itemId);
      provisionalTemplateRef.current = undefined;
    }
  }, [
    clearDragAppearance,
    clearPendingExistingDrag,
    dragCoordinator,
    releaseTemplateComponent,
  ]);

  const releaseProvisionalTemplate = useCallback(() => {
    const provisional = provisionalTemplateRef.current;
    if (provisional) {
      releaseTemplateComponent?.(provisional.itemId);
      provisionalTemplateRef.current = undefined;
    }
  }, [releaseTemplateComponent]);

  const handleDragEnd = useCallback<GridLayoutDragEndHandler>(
    (_evt, dropped) => {
      clearDragAppearance();
      if (!dropped) {
        handleCancelDrag();
      }
      provisionalTemplateRef.current = undefined;
    },
    [clearDragAppearance, handleCancelDrag],
  );

  const addChildComponent = useCallback(
    (
      component: ReactElement,
      { column, header, id, row, title, type }: GridModelChildItem,
    ) => {
      // TODO we want to store components internally in a map, as well as providing an
      // array for rendering. The map will be used for persistence, to tie the component
      // to layout props - Q do we need to, can't the layout props be derived from the
      // GridLayoutItem ?

      if (type === "stacked-content") {
        const stackedGridItem = getGridItemChild(childrenRef.current, id);
        const newChild = addChildToStackedGridItem(
          stackedGridItem,
          component,
        ) as ReactElement<GridLayoutItemProps>;
        setChildren((c) =>
          c.map((child) => (child.props.id === id ? newChild : child)),
        );
      } else {
        const newChild = (
          <GridLayoutItem
            data-drop-target
            header={header}
            id={id}
            key={id}
            resizeable="hv"
            style={{
              gridArea: getGridArea({ column, row }),
            }}
            title={title}
          >
            {component}
          </GridLayoutItem>
        );
        setChildren((c) => c.concat(newChild));
      }
    },
    [setChildren],
  );

  const replaceChildComponent = useCallback(
    (
      targetItemId: string,
      component: ReactElement,
      { column, header, id, row, title }: GridModelChildItem,
    ) => {
      // TODO we want to store components internally in a map, as well as providing an
      // array for rendering. The map will be used for persistence, to tie the component
      // to layout props - Q do we need to, can't the layout props be derived from the
      // GridLayoutItem ?

      const newChild = (
        <GridLayoutItem
          data-drop-target
          header={header}
          id={id}
          key={id}
          resizeable="hv"
          style={{
            gridArea: getGridArea({ column, row }),
          }}
          title={title}
        >
          {component}
        </GridLayoutItem>
      );
      setChildren((c) =>
        c.map((child) => (child.props.id === targetItemId ? newChild : child)),
      );
    },
    [setChildren],
  );

  /**
   * payload is either the id of an existing gridLayoutItem that we are dragging
   * of a json description of a new component
   */
  const prepareDragSource = useCallback(
    (dragSource: Parameters<GridLayoutDropHandler>[1]) => {
      if (sourceIsTemplate(dragSource)) {
        let provisional = provisionalTemplateRef.current;
        if (!provisional || provisional.template !== dragSource) {
          if (provisional) {
            releaseTemplateComponent?.(provisional.itemId);
          }
          const itemId = uuid();
          const component = isTypedComponentTemplate(dragSource)
            ? renderTemplateComponent?.(dragSource, itemId)
            : (() => {
                const { label: _label, ...layout } = JSON.parse(
                  dragSource.componentJson,
                );
                return layoutFromJson(layout as LayoutJSON);
              })();
          if (!component) {
            throw Error(
              `[useGridLayout#${id}] component template could not be rendered`,
            );
          }
          provisional = {
            component,
            itemId,
            template: dragSource,
          };
          provisionalTemplateRef.current = provisional;
        }
        if (
          dragCoordinator.state.phase !== "dragging" &&
          dragCoordinator.state.phase !== "previewing"
        ) {
          const begun = dragCoordinator.begin({
            item: {
              column: { span: 1, start: 1 },
              dropTarget: true,
              header: layoutOptions?.newChildItem.header,
              id: provisional.itemId,
              resizeable: "hv",
              row: { span: 1, start: 1 },
              title: dragSource.label ?? "New Item",
            },
            kind: "palette-template",
            templateId: isTypedComponentTemplate(dragSource)
              ? `${dragSource.component.type}@${dragSource.component.version}`
              : dragSource.componentJson,
          });
          if (!begun.ok) {
            releaseProvisionalTemplate();
            throw Error(begun.error.message);
          }
        }
      } else if (
        sourceIsComponent(dragSource) &&
        dragCoordinator.state.phase !== "dragging" &&
        dragCoordinator.state.phase !== "previewing"
      ) {
        clearPendingExistingDrag();
        const begun = dragCoordinator.begin({
          itemId: dragSource.id,
          kind: "existing-item",
          sourceGridId: dragSource.layoutId,
        });
        if (!begun.ok) {
          throw Error(begun.error.message);
        }
      } else if (
        sourceIsTabbedComponent(dragSource) &&
        dragCoordinator.state.phase !== "dragging" &&
        dragCoordinator.state.phase !== "previewing"
      ) {
        const begun = dragCoordinator.begin({
          itemId: dragSource.tab.id,
          kind: "stack-member",
          selected: dragSource.isSelectedTab,
          sourceGridId: dragSource.layoutId,
          stackId: dragSource.tabsId,
        });
        if (!begun.ok) {
          throw Error(begun.error.message);
        }
      }
    },
    [
      clearPendingExistingDrag,
      dragCoordinator,
      id,
      layoutOptions?.newChildItem.header,
      releaseTemplateComponent,
      releaseProvisionalTemplate,
      renderTemplateComponent,
    ],
  );

  const handleDragLeave = useCallback(() => {
    const templateDrag =
      dragCoordinator.state.phase !== "idle" &&
      dragCoordinator.state.source.kind === "palette-template";
    if (dragCoordinator.state.phase === "previewing") {
      const result = dragCoordinator.clearPreview();
      if (!result.ok) {
        throw Error(result.error.message);
      }
    }
    if (templateDrag && dragCoordinator.state.phase === "dragging") {
      const result = dragCoordinator.cancel();
      if (!result.ok) {
        throw Error(result.error.message);
      }
    }
    releaseProvisionalTemplate();
  }, [dragCoordinator, releaseProvisionalTemplate]);

  const handleDragPreview = useCallback<GridLayoutDropHandler>(
    (targetItemId, dragSource, position) => {
      const targetGridItem = gridModel.getChildItem(targetItemId, true);
      if (
        position === "centre" &&
        isStackedItem(targetGridItem) &&
        isDragOfItem(dragSource, targetItemId)
      ) {
        return false;
      }
      prepareDragSource(dragSource);
      const targetId =
        isGridLayoutSplitDirection(position) && isStackedItem(targetGridItem)
          ? targetGridItem.stackId
          : targetItemId;
      const intent = getDropIntent(position, targetGridItem);
      if (!intent) {
        return false;
      }
      const previewed = dragCoordinator.preview({
        gridId: id,
        intent,
        targetId,
      });
      if (!previewed.ok) {
        handleCancelDrag();
        return false;
      }
      const cleared = dragCoordinator.clearPreview();
      if (!cleared.ok) {
        throw Error(cleared.error.message);
      }
      return true;
    },
    [dragCoordinator, gridModel, handleCancelDrag, id, prepareDragSource],
  );

  const handleDrop = useCallback<GridLayoutDropHandler>(
    (targetItemId, dragSource, position) => {
      containerRef.current?.classList.remove("vuuDragging");

      prepareDragSource(dragSource);
      const existingPlaceholderPreview =
        position === "centre" &&
        dragCoordinator.state.phase === "previewing" &&
        dragCoordinator.state.source.kind === "palette-template" &&
        dragCoordinator.state.target.intent.kind === "replace" &&
        dragCoordinator.state.target.targetId === targetItemId;
      const replacingPlaceholder =
        position === "centre" && !contentRegistryRef.current.has(targetItemId);
      const targetGridItem = existingPlaceholderPreview
        ? undefined
        : gridModel.getChildItem(targetItemId, true);

      const intent = getDropIntent(position, targetGridItem);
      if (!intent) {
        handleCancelDrag();
        return false;
      }
      const replacingStackMember = intent.kind === "replace-stack-member";
      const targetId =
        isGridLayoutSplitDirection(position) &&
        targetGridItem &&
        isStackedItem(targetGridItem)
          ? targetGridItem.stackId
          : targetItemId;
      const preview =
        existingPlaceholderPreview ||
        dragCoordinator.preview({
          gridId: id,
          intent,
          targetId,
        }).ok;
      if (!preview) {
        handleCancelDrag();
        return false;
      }
      const committed = dragCoordinator.commit();
      if (!committed.ok) {
        throw Error(committed.error.message);
      }
      clearDragAppearance();

      if (!sourceIsTemplate(dragSource) && position === "centre") {
        setChildren((current) =>
          current.filter((child) => child.props.id !== targetItemId),
        );
      } else if (sourceIsTemplate(dragSource)) {
        const provisional = provisionalTemplateRef.current;
        if (!provisional) {
          throw Error(`[useGridLayout#${id}] template item id not allocated`);
        }
        const newItem = gridModel.getChildItem(provisional.itemId, true);
        if (replacingStackMember) {
          addChildComponent(provisional.component, newItem);
          setChildren((current) =>
            current.filter((child) => child.props.id !== targetItemId),
          );
        } else if (position === "centre" && !replacingPlaceholder) {
          replaceChildComponent(targetItemId, provisional.component, newItem);
        } else {
          addChildComponent(provisional.component, newItem);
        }
        provisionalTemplateRef.current = undefined;
      }
      return true;
    },
    [
      addChildComponent,
      clearDragAppearance,
      gridModel,
      handleCancelDrag,
      id,
      dragCoordinator,
      prepareDragSource,
      replaceChildComponent,
      setChildren,
    ],
  );

  /**
   * Checks that the dragged item can dock against `edge`, `size` pixels across
   * it. Stack tabs can't be docked.
   */
  const handleDockPreview = useCallback<GridLayoutDockHandler>(
    (edge, dragSource, size) => {
      if (sourceIsTabbedComponent(dragSource)) {
        return false;
      }
      prepareDragSource(dragSource);
      const previewed = dragCoordinator.preview({
        gridId: id,
        intent: { edge, kind: "dock", size },
        targetId: id,
      });
      if (!previewed.ok) {
        return false;
      }
      const cleared = dragCoordinator.clearPreview();
      if (!cleared.ok) {
        throw Error(cleared.error.message);
      }
      return true;
    },
    [dragCoordinator, id, prepareDragSource],
  );

  const handleDockDrop = useCallback<GridLayoutDockHandler>(
    (edge, dragSource, size) => {
      containerRef.current?.classList.remove("vuuDragging");
      if (sourceIsTabbedComponent(dragSource)) {
        handleCancelDrag();
        return false;
      }
      prepareDragSource(dragSource);
      const previewed = dragCoordinator.preview({
        gridId: id,
        intent: { edge, kind: "dock", size },
        targetId: id,
      });
      if (!previewed.ok) {
        handleCancelDrag();
        return false;
      }
      const committed = dragCoordinator.commit();
      if (!committed.ok) {
        throw Error(committed.error.message);
      }
      clearDragAppearance();
      if (sourceIsTemplate(dragSource)) {
        const provisional = provisionalTemplateRef.current;
        if (!provisional) {
          throw Error(`[useGridLayout#${id}] template item id not allocated`);
        }
        addChildComponent(
          provisional.component,
          gridModel.getChildItem(provisional.itemId, true),
        );
        provisionalTemplateRef.current = undefined;
      }
      return true;
    },
    [
      addChildComponent,
      clearDragAppearance,
      dragCoordinator,
      gridModel,
      handleCancelDrag,
      id,
      prepareDragSource,
    ],
  );

  const handleDetachTab = useCallback<DragContextDetachTabHandler>(
    ({ gridId, itemId, tabsId }) => {
      if (gridId === id) {
        const stack = snapshot.stacks.find(({ id }) => id === tabsId);
        if (!itemId || !stack?.itemIds.includes(itemId)) {
          throw Error(
            `[useGridLayout#${id}] cannot identify dragged tab #${itemId}`,
          );
        }
        const result = dragCoordinator.begin({
          itemId,
          kind: "stack-member",
          selected: stack?.selectedItemId === itemId,
          sourceGridId: id,
          stackId: tabsId,
        });
        if (!result.ok) {
          throw Error(result.error.message);
        }
      }
    },
    [dragCoordinator, id, snapshot],
  );

  const handleCancelTabDrag = useCallback<DragContextCancelTabDragHandler>(
    ({ gridId }) => {
      if (
        gridId === id &&
        (dragCoordinator.state.phase === "dragging" ||
          dragCoordinator.state.phase === "previewing")
      ) {
        const result = dragCoordinator.cancel();
        if (!result.ok) {
          throw Error(result.error.message);
        }
      }
    },
    [dragCoordinator, id],
  );

  const handleDropStackedItem = useCallback<DragContextDropHandler>(
    ({ dragSource, tabsId: targetStackItemId, dropPosition }) => {
      if (!targetStackItemId || !dropPosition) {
        throw Error(
          "[useGridLayout] handleDropStackedItem no details of the stacked drop target",
        );
      }
      const targetStack = snapshot.stacks.find(
        ({ id }) => id === targetStackItemId,
      );
      if (!targetStack) {
        throw Error(
          `[useGridLayout#${id}] stack drop target #${targetStackItemId} not found`,
        );
      }
      const targetItemId = targetStack.itemIds.find(
        (itemId) => itemId === dropPosition.target,
      );
      if (!targetItemId) {
        throw Error(
          `[useGridLayout#${id}] stack item drop target #${dropPosition.target} not found`,
        );
      }

      let component: ReactElement | undefined;
      let newChildId: string | undefined;
      if (sourceIsTemplate(dragSource)) {
        newChildId = uuid();
        component = isTypedComponentTemplate(dragSource)
          ? renderTemplateComponent?.(dragSource, newChildId)
          : (() => {
              const { label: _label, ...layout } = JSON.parse(
                dragSource.componentJson,
              );
              return layoutFromJson(layout as LayoutJSON);
            })();
        if (!component) {
          throw Error(
            `[useGridLayout#${id}] component template could not be rendered`,
          );
        }
        const begun = dragCoordinator.begin({
          item: {
            column: { span: 1, start: 1 },
            dropTarget: true,
            header: layoutOptions?.newChildItem.header,
            id: newChildId,
            resizeable: "hv",
            row: { span: 1, start: 1 },
            title: dragSource.label ?? "New Item",
          },
          kind: "palette-template",
          templateId: isTypedComponentTemplate(dragSource)
            ? `${dragSource.component.type}@${dragSource.component.version}`
            : dragSource.componentJson,
        });
        if (!begun.ok) {
          throw Error(begun.error.message);
        }
      } else if (
        sourceIsComponent(dragSource) &&
        dragCoordinator.state.phase === "idle"
      ) {
        const begun = dragCoordinator.begin({
          itemId: dragSource.id,
          kind: "existing-item",
          sourceGridId: dragSource.layoutId,
        });
        if (!begun.ok) {
          throw Error(begun.error.message);
        }
      }

      const preview = dragCoordinator.preview({
        gridId: id,
        intent: {
          kind: "stack",
          position: dropPosition.position,
          targetItemId,
        },
        targetId: targetStackItemId,
      });
      if (!preview.ok) {
        if (
          dragCoordinator.state.phase === "dragging" ||
          dragCoordinator.state.phase === "previewing"
        ) {
          dragCoordinator.cancel();
        }
        return;
      }
      const committed = dragCoordinator.commit();
      if (!committed.ok) {
        throw Error(committed.error.message);
      }
      clearDragAppearance();
      if (component && newChildId) {
        addChildComponent(component, gridModel.getChildItem(newChildId, true));
      }
    },
    [
      addChildComponent,
      clearDragAppearance,
      dragCoordinator,
      gridModel,
      id,
      layoutOptions?.newChildItem.header,
      renderTemplateComponent,
      snapshot,
    ],
  );

  const dispatchGridLayoutAction = useCallback<GridLayoutDispatch>(
    (action) => {
      switch (action.type) {
        case "close": {
          throwForGridCommandFailure(
            gridController.dispatch({
              itemId: action.id,
              reason: "close",
              type: "remove-item",
            }),
          );
          setChildren((children) =>
            children.filter((child) => child.props.id !== action.id),
          );
          break;
        }
        case "rename-tab":
          throwForGridCommandFailure(
            gridController.dispatch({
              itemId: action.id,
              title: action.title,
              type: "rename-item",
            }),
          );
          break;
        case "add-tabbed-child":
          {
            const { componentTemplate, title, stackId } = action;
            const { dropTarget = true } = componentTemplate;
            const { column, row } = gridModel.getChildItem(stackId, true);

            const newChildId = uuid();
            const component = isTypedComponentTemplate(componentTemplate)
              ? renderTemplateComponent?.(componentTemplate, newChildId)
              : layoutFromJson({
                  ...JSON.parse(componentTemplate.componentJson),
                  title,
                } as LayoutJSON);
            if (!component) {
              throw Error(
                `[useGridLayout#${id}] component template could not be rendered`,
              );
            }
            throwForGridCommandFailure(
              gridController.dispatch({
                item: {
                  id: newChildId,
                  column: {
                    span: column.end - column.start,
                    start: column.start,
                  },
                  dropTarget: dropTarget || undefined,
                  header: layoutOptions?.newChildItem.header,
                  resizeable: "hv",
                  row: { span: row.end - row.start, start: row.start },
                  title: title ?? componentTemplate.label ?? "New Item",
                },
                stackId,
                type: "add-stack-item",
              }),
            );
            const gridModelChildItem = gridModel.getChildItem(newChildId, true);

            addChildComponent(component, gridModelChildItem);

            throwForGridCommandFailure(
              gridController.dispatch({
                itemId: newChildId,
                stackId,
                type: "select-stack-item",
              }),
            );
          }
          break;
        case "resize-grid-column":
          throwForGridCommandFailure(
            gridController.dispatch({
              index: action.trackIndex,
              size: action.value,
              track: "column",
              type: "resize-track",
            }),
          );
          break;
        case "resize-grid-row":
          throwForGridCommandFailure(
            gridController.dispatch({
              index: action.trackIndex,
              size: action.value,
              track: "row",
              type: "resize-track",
            }),
          );
          break;
        case "select-tab":
          throwForGridCommandFailure(
            gridController.dispatch({
              itemId: action.itemId,
              stackId: action.stackId,
              type: "select-stack-item",
            }),
          );
          break;
        case "switch-tab":
          throw new GridCommandExecutionError({
            code: "UNSUPPORTED_ACTION",
            message:
              "GridLayoutAction 'switch-tab' has no supported legacy semantics",
          });
        default:
          return assertNeverGridLayoutAction(action);
      }
    },
    [
      addChildComponent,
      gridController,
      gridModel,
      id,
      layoutOptions?.newChildItem.header,
      renderTemplateComponent,
      setChildren,
    ],
  );

  const insertTemplate = useCallback(
    (template: ComponentTemplate, placement: GridTemplatePlacement) => {
      const element = containerRef.current;
      if (!element) {
        throw Error(`[useGridLayout#${id}] insertTemplate, grid not mounted`);
      }
      const { phase } = dragCoordinator.state;
      if (phase === "dragging" || phase === "previewing") {
        throw Error(
          `[useGridLayout#${id}] insertTemplate, a drag is in progress`,
        );
      }
      const before = gridController.getSnapshot();
      const { targetId } = placement;
      if (!before.items.some(({ id: itemId }) => itemId === targetId)) {
        throw Error(
          `[useGridLayout#${id}] insertTemplate, target #${targetId} not found`,
        );
      }
      const targetStack = before.stacks.find(({ itemIds }) =>
        itemIds.includes(targetId),
      );
      const source: TemplateSource = {
        ...template,
        element,
        layoutId: id,
        type: "template",
      };
      const stackAfter = (stackId: string) =>
        handleDropStackedItem({
          dragSource: source,
          dropPosition: { position: "after", target: targetId },
          tabsId: stackId,
          type: "drop",
        });

      if (placement.kind === "split") {
        if (!handleDrop(targetId, source, placement.position)) {
          throw Error(`[useGridLayout#${id}] insertTemplate, split rejected`);
        }
      } else if (targetStack) {
        stackAfter(targetStack.id);
        if (placement.kind === "replace") {
          dispatchGridLayoutAction({ id: targetId, type: "close" });
        }
      } else if (
        !handleDrop(
          targetId,
          source,
          placement.kind === "replace" ? "centre" : "header",
        )
      ) {
        throw Error(
          `[useGridLayout#${id}] insertTemplate, ${placement.kind} rejected`,
        );
      }

      const previousIds = new Set(before.items.map(({ id: itemId }) => itemId));
      const inserted = gridController
        .getSnapshot()
        .items.find(
          ({ id: itemId }) =>
            !previousIds.has(itemId) && contentRegistryRef.current.has(itemId),
        );
      if (!inserted) {
        throw Error(
          `[useGridLayout#${id}] insertTemplate, ${placement.kind} rejected`,
        );
      }
      return inserted.id;
    },
    [
      dispatchGridLayoutAction,
      dragCoordinator,
      gridController,
      handleDrop,
      handleDropStackedItem,
      id,
    ],
  );

  const commandsRegistry = useGridLayoutCommandsRegistry();
  useEffect(() => {
    if (!commandsRegistry) {
      return;
    }
    const commands: GridLayoutCommands = {
      getContentItemIds: () =>
        gridController
          .getSnapshot()
          .items.filter(({ id: itemId }) =>
            contentRegistryRef.current.has(itemId),
          )
          .map(({ id: itemId }) => itemId),
      getPlaceholderIds: () =>
        gridController
          .getSnapshot()
          .items.filter(
            ({ id: itemId }) => !contentRegistryRef.current.has(itemId),
          )
          .map(({ id: itemId }) => itemId),
      getMaximizedId: () => maximizedIdRef.current,
      getSnapshot: gridController.getSnapshot,
      gridId: id,
      insertTemplate,
      maximize: (itemId) => {
        if (!maximize(itemId)) {
          throw Error(
            `[useGridLayout#${id}] maximize, #${itemId} is not a maximizable item or stack`,
          );
        }
      },
      restore,
      subscribe: gridController.subscribe,
    };
    return commandsRegistry.register(commands);
  }, [
    commandsRegistry,
    gridController,
    id,
    insertTemplate,
    maximize,
    maximizedIdRef,
    restore,
  ]);

  useEffect(() => {
    return gridController.subscribeCommitted((transition) => {
      const { kind, snapshot } = transition;
      if (kind === "undo" || kind === "redo") {
        restoreChildren(snapshot);
      }
      const historyItemIds = gridHistory.getItemIds(gridController);
      for (const itemId of retainedContentRef.current.keys()) {
        if (!historyItemIds.has(itemId)) {
          retainedContentRef.current.delete(itemId);
        }
      }
      saveGridLayout(id, gridSnapshotToGridLayoutDescriptor(snapshot));
      onCommittedSnapshot?.(
        transition,
        gridModel
          .getPlaceholders()
          .map(({ id: placeholderId }) => placeholderId),
        historyItemIds,
      );
    });
  }, [
    gridController,
    gridHistory,
    gridModel,
    id,
    onCommittedSnapshot,
    restoreChildren,
    saveGridLayout,
  ]);

  return {
    children: renderedChildren,
    history: gridHistory,
    containerCallback,
    containerRef,
    dispatchGridLayoutAction,
    gridController,
    gridLayoutModel,
    gridModel,
    gridSnapshot: snapshot,
    maximizeRefusedIds,
    maximizedId,
    nonContentGridItems,
    onCancelDrag: handleCancelDrag,
    onCancelTabDrag: handleCancelTabDrag,
    onDetachTab: handleDetachTab,
    onDockDrop: handleDockDrop,
    onDockPreview: handleDockPreview,
    onDragEnd: handleDragEnd,
    onDragLeave: handleDragLeave,
    onDragPreview: handleDragPreview,
    onDragStart: handleDragStart,
    onDrop: handleDrop,
    onDropStackedItem: handleDropStackedItem,
    restore,
    setContentMaximizable,
    stackTemplates,
    toggleMaximized,
  };
};
