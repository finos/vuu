import {
  DragDropProviderNext,
  type TemplateSource,
  type TypedComponentTemplate,
  useDraggable,
  useOptionalDragContext,
} from "@vuu-ui/grid-layout";
import { queryClosest } from "@vuu-ui/vuu-utils";
import {
  type DragEvent,
  type DragEventHandler,
  type ReactNode,
  useCallback,
  useId,
} from "react";

const NOOP = () => undefined;

/**
 * Supplies the drag runtime that `useWorkspaceDragSource` needs, for drag
 * sources rendered outside a workspace GridLayout, such as a palette or a
 * list of tables in a navigation panel. Render it inside `WorkspaceProvider`,
 * which shares one template drag session with every workspace below it.
 * Renders its children unchanged when a drag runtime is already present.
 */
export const WorkspaceDragSourceScope = ({
  children,
}: {
  children: ReactNode;
}) => {
  const dragContext = useOptionalDragContext();
  const scopeId = useId();
  if (dragContext) {
    return children;
  }
  return (
    <DragDropProviderNext
      dragSources={{}}
      onCancelTabDrag={NOOP}
      onDetachTab={NOOP}
      onDrop={NOOP}
    >
      <div
        className="vuuGridLayout"
        id={`vuu-workspace-drag-source-${scopeId}`}
        style={{ display: "contents" }}
      >
        {children}
      </div>
    </DragDropProviderNext>
  );
};

export interface WorkspaceDragSourceProps {
  "data-template-component-type": string;
  draggable: true;
  onDragEnd: DragEventHandler<HTMLElement>;
  onDragStart: DragEventHandler<HTMLElement>;
}

export interface WorkspaceDragSourceOptions {
  /** Called when the drag ends; `dropped` is false if it was cancelled. */
  onDragEnd?: (dropped: boolean) => void;
}

/**
 * Makes an element a drag source for a workspace item: spread the returned
 * props onto it. Dropping it on a workspace adds an item rendered from
 * `template`. Use within `WorkspaceDragSourceScope`.
 */
export const useWorkspaceDragSource = (
  template: TypedComponentTemplate,
  { onDragEnd }: WorkspaceDragSourceOptions = {},
): WorkspaceDragSourceProps => {
  if (!useOptionalDragContext()) {
    throw Error(
      "[useWorkspaceDragSource] no drag runtime, render the drag source within WorkspaceDragSourceScope",
    );
  }
  const getDragSource = useCallback(
    (event: DragEvent<Element>): TemplateSource => {
      const element = event.currentTarget as HTMLElement;
      return {
        ...template,
        element,
        layoutId:
          queryClosest(element, ".vuuGridLayout")?.id ??
          "vuu-workspace-drag-source",
        type: "template",
      };
    },
    [template],
  );
  const handleDragEnd = useCallback(
    (_event: DragEvent<HTMLElement>, dropped: boolean) => onDragEnd?.(dropped),
    [onDragEnd],
  );
  const draggable = useDraggable({ getDragSource, onDragEnd: handleDragEnd });
  return {
    ...draggable,
    "data-template-component-type": template.component.type,
    draggable: true,
  };
};
