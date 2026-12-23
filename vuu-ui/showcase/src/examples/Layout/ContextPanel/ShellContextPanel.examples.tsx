import { Button, FlexLayout, StackLayout, Text } from "@salt-ds/core";
import {
  type ContextPanelClaimOptions,
  type ContextPanelPlacement,
  type ContextPanelSlotPlacement,
  ModuleContextPanel,
  ShellContextPanel,
  ShellContextPanelProvider,
  useContextPanel,
  useContextPanelSlot,
  useHideContextPanel,
} from "@vuu-ui/core";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

const ModuleName = createContext("shell");

const ModuleDetails = () => (
  <StackLayout gap={1}>
    <Text>Content of {useContext(ModuleName)}</Text>
    <Button>Edit</Button>
  </StackLayout>
);

const ModuleButtons = () => {
  const name = useContext(ModuleName);
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  return (
    <FlexLayout gap={1}>
      <Button onClick={() => showContextPanel(<ModuleDetails />, name)}>
        Show {name}
      </Button>
      <Button onClick={hideContextPanel}>Hide {name}</Button>
    </FlexLayout>
  );
};

const Module = ({
  name,
  placement,
}: {
  name: string;
  placement?: ContextPanelPlacement;
}) => (
  <div
    data-testid={name}
    style={{ flex: 1, padding: 8, position: "relative" }}
  >
    <ModuleName.Provider value={name}>
      <ModuleContextPanel placement={placement}>
        <ModuleButtons />
      </ModuleContextPanel>
    </ModuleName.Provider>
  </div>
);

const Shell = ({
  children,
  defaultPlacement,
}: {
  children: ReactNode;
  defaultPlacement?: ContextPanelSlotPlacement;
}) => (
  <ShellContextPanelProvider defaultPlacement={defaultPlacement}>
    <FlexLayout gap={0} style={{ height: 400, width: "100%" }}>
      <StackLayout gap={0} style={{ flex: 1 }}>
        {children}
      </StackLayout>
      <ShellContextPanel />
    </FlexLayout>
  </ShellContextPanelProvider>
);

/** Two modules share the shell's panel. The latest to show content has it. */
export const SharedShellPanel = () => {
  const [mounted, setMounted] = useState(true);
  return (
    <Shell>
      <Module name="Orders" />
      {mounted ? <Module name="Baskets" /> : null}
      <Button onClick={() => setMounted(false)}>Unmount Baskets</Button>
    </Shell>
  );
};

/** Baskets shows its content in a panel of its own. */
export const ModulePanel = () => (
  <Shell>
    <Module name="Orders" />
    <Module name="Baskets" placement="module" />
  </Shell>
);

/** Content takes its own column, unless its owner asks for an overlay. */
export const InlineByDefault = () => (
  <Shell defaultPlacement="inline">
    <Module name="Orders" />
    <SlotOwner label="overlay" options={{ placement: "overlay" }} />
  </Shell>
);

/** Claims the panel itself, rather than showing content with the hooks. */
const SlotOwner = ({
  label,
  options,
}: {
  label: string;
  options?: ContextPanelClaimOptions;
}) => {
  const slot = useContextPanelSlot();
  const [owner] = useState(() => ({}));
  const [released, setReleased] = useState("");
  const release = slot?.release;
  useEffect(() => () => release?.(owner), [owner, release]);
  return (
    <FlexLayout gap={1} padding={1}>
      <Button
        onClick={() => {
          setReleased("");
          slot?.claim(owner, label, setReleased, options);
        }}
      >
        Claim {label}
      </Button>
      <Button onClick={() => slot?.release(owner)}>Release {label}</Button>
      <Text data-testid={`${label}-released`}>{released}</Text>
    </FlexLayout>
  );
};

const NavigateButton = () => {
  const slot = useContextPanelSlot();
  return <Button onClick={slot?.closeOnNavigation}>Navigate</Button>;
};

/** Owners choose how the panel opens, and when it closes. */
export const ClaimOptions = () => (
  <Shell>
    <Module name="Orders" />
    <SlotOwner label="plain" />
    <SlotOwner label="inline" options={{ placement: "inline" }} />
    <SlotOwner label="kept" options={{ keepOnNavigation: true }} />
    <SlotOwner label="quiet" options={{ autoFocus: false }} />
    <NavigateButton />
  </Shell>
);
