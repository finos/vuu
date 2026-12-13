import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogHeader,
} from "@salt-ds/core";
import {
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

export type ShowContextPanel = (
  component: string | ReactElement,
  title: string,
  componentProps?: unknown,
) => void;

export type HideContextPanel = () => void;

export interface ContextPanelContextProps {
  hideContextPanel?: HideContextPanel;
  /**
   * True when content is shown in a context panel, because a provider has a
   * showContextPanel implementation. Otherwise it is shown in a Dialog.
   */
  isContextPanelAvailable?: boolean;
  showContextPanel: ShowContextPanel;
}

export type ResolveContextPanelComponent = (
  component: string,
  componentProps?: unknown,
) => ReactElement;

const UndefinedShowContextPanel: ShowContextPanel = () => {
  console.warn(
    "[ContextPanelContext] no implementation for showContextPanel, you need to add a ContextPanelProvider",
  );
};

export const ContextPanelContext = createContext<ContextPanelContextProps>({
  showContextPanel: UndefinedShowContextPanel,
});

export interface ContextPanelProviderProps
  extends Pick<
    Partial<ContextPanelContextProps>,
    "hideContextPanel" | "showContextPanel"
  > {
  children: ReactNode;
  /** Creates the element for a component passed by name. */
  resolveComponent?: ResolveContextPanelComponent;
}

/**
 * Provides `showContextPanel`/`hideContextPanel`. Without an implementation,
 * own or inherited, content is shown in a Dialog.
 */
export const ContextPanelProvider = ({
  children,
  hideContextPanel: hideContextPanelProp,
  resolveComponent,
  showContextPanel: showContextPanelProp,
}: ContextPanelProviderProps) => {
  const {
    hideContextPanel: inheritedHideContextPanel,
    isContextPanelAvailable: inheritedIsContextPanelAvailable = false,
    showContextPanel: inheritedShowContextPanel,
  } = useContext(ContextPanelContext);
  const [dialog, setDialog] = useState<ReactElement | null>(null);

  const closeDialog = useCallback(() => setDialog(null), []);
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        closeDialog();
      }
    },
    [closeDialog],
  );

  const hasInheritedImplementation =
    inheritedShowContextPanel !== UndefinedShowContextPanel;

  const isContextPanelAvailable =
    showContextPanelProp !== undefined || inheritedIsContextPanelAvailable;

  const hideContextPanel =
    hideContextPanelProp ??
    (showContextPanelProp || hasInheritedImplementation
      ? inheritedHideContextPanel
      : closeDialog);

  const showContextPanel = useCallback<ShowContextPanel>(
    (component, title, componentProps) => {
      const resolvedComponent =
        typeof component === "string" && resolveComponent
          ? resolveComponent(component, componentProps)
          : component;
      if (showContextPanelProp) {
        showContextPanelProp(resolvedComponent, title, componentProps);
      } else if (hasInheritedImplementation) {
        inheritedShowContextPanel(resolvedComponent, title, componentProps);
      } else {
        if (!isValidElement(resolvedComponent)) {
          throw new Error(
            `Context panel component "${component}" requires a configured resolver`,
          );
        }
        setDialog(
          <Dialog open={true} onOpenChange={handleOpenChange}>
            <DialogCloseButton
              appearance="transparent"
              data-embedded
              data-icon="close"
              onClick={closeDialog}
              sentiment="neutral"
            />
            <DialogHeader header={title} />
            <DialogContent>{resolvedComponent}</DialogContent>
          </Dialog>,
        );
      }
    },
    [
      closeDialog,
      handleOpenChange,
      hasInheritedImplementation,
      inheritedShowContextPanel,
      resolveComponent,
      showContextPanelProp,
    ],
  );

  const value = useMemo(
    () => ({ hideContextPanel, isContextPanelAvailable, showContextPanel }),
    [hideContextPanel, isContextPanelAvailable, showContextPanel],
  );

  return (
    <ContextPanelContext.Provider value={value}>
      {children}
      {dialog}
    </ContextPanelContext.Provider>
  );
};

export function useContextPanel() {
  const { showContextPanel } = useContext(ContextPanelContext);
  return showContextPanel;
}

export function useHideContextPanel() {
  const { hideContextPanel } = useContext(ContextPanelContext);
  return hideContextPanel;
}

/**
 * True if showContextPanel shows content in a context panel, rather than a
 * Dialog.
 */
export function useContextPanelAvailable() {
  const { isContextPanelAvailable = false } = useContext(ContextPanelContext);
  return isContextPanelAvailable;
}
