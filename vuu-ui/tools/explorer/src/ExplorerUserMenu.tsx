import {
  Avatar,
  Button,
  Overlay,
  OverlayPanel,
  OverlayPanelContent,
  OverlayTrigger,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import { usePortalSaveStatus, useSavedStateDialog } from "@vuu-ui/core";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useState,
} from "react";

export type ColourMode = "light" | "dark" | "system";

const COLOUR_MODES: { label: string; mode: ColourMode }[] = [
  { label: "Light", mode: "light" },
  { label: "Dark", mode: "dark" },
  { label: "System", mode: "system" },
];

/** A Vuu server the user can switch to. */
export interface ExplorerUserMenuServer {
  id: string;
  label: string;
}

const MINUTE = 60_000;

/** When saved state was last written, as "Saved 2m ago". */
const savedAgo = (lastSavedAt: number, now: number) => {
  const minutes = Math.floor((now - lastSavedAt) / MINUTE);
  if (minutes < 1) return "Saved just now";
  if (minutes < 60) return `Saved ${minutes}m ago`;
  return `Saved ${Math.floor(minutes / 60)}h ago`;
};

/** Whether saved state is being written, or when it last was. */
const useSavedText = () => {
  const status = usePortalSaveStatus();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), MINUTE);
    return () => window.clearInterval(timer);
  }, []);
  if (status?.saving) return "Saving…";
  return status?.lastSavedAt ? savedAgo(status.lastSavedAt, now) : undefined;
};

const MenuButton = ({
  children,
  endAdornment,
  icon,
  onClick,
}: {
  children: ReactNode;
  endAdornment?: ReactNode;
  icon?: string;
  onClick: () => void;
}) => (
  <Button
    appearance="transparent"
    className="vuuExplorerUser-item"
    onClick={onClick}
    sentiment="neutral"
  >
    <span aria-hidden className="vuuExplorerUser-itemIcon">
      {icon ? <Icon name={icon} /> : null}
    </span>
    <span className="vuuExplorerUser-itemLabel">{children}</span>
    {endAdornment}
  </Button>
);

const Identity = ({
  serverLabel,
  serverUrl,
  username,
}: {
  serverLabel?: string;
  serverUrl?: string;
  username: string;
}) => (
  <span className="vuuExplorerUser-identity">
    <Text className="vuuExplorerUser-name">{username}</Text>
    {serverLabel ? (
      <Text
        className="vuuExplorerUser-detail"
        color="secondary"
        styleAs="label"
      >
        {serverLabel}
      </Text>
    ) : null}
    {serverUrl ? (
      <Text
        className="vuuExplorerUser-detail"
        color="secondary"
        styleAs="label"
      >
        {serverUrl}
      </Text>
    ) : null}
  </span>
);

export interface ExplorerUserMenuProps {
  /** The colour mode chosen. With onColourModeChange, the popup offers it. */
  colourMode?: ColourMode;
  /** Shows the avatar alone, as the trigger. */
  compact?: boolean;
  onColourModeChange?: (mode: ColourMode) => void;
  onLogout?: () => void;
  /**
   * Switches to another of `servers`, by its id. With it, the popup lists
   * the other servers to switch to.
   */
  onSwitchServer?: (serverId: string) => void;
  /** The id of the Vuu server signed in to. */
  serverId?: string;
  /** The name of the Vuu server signed in to. */
  serverLabel?: string;
  servers?: ExplorerUserMenuServer[];
  /** The Vuu server's websocket url, shown in the popup. */
  serverUrl?: string;
  username: string;
}

/**
 * The signed-in user, at the foot of the side panel. Their avatar opens a
 * popup with who and where they are signed in, the colour mode, Saved
 * state, the other Vuu servers to switch to, and Log out.
 */
export const ExplorerUserMenu = ({
  colourMode,
  compact = false,
  onColourModeChange,
  onLogout,
  onSwitchServer,
  serverId,
  serverLabel,
  servers = [],
  serverUrl,
  username,
}: ExplorerUserMenuProps) => {
  const [open, setOpen] = useState(false);
  const savedState = useSavedStateDialog();
  const savedText = useSavedText();
  const otherServers = onSwitchServer
    ? servers.filter(({ id }) => id !== serverId)
    : [];
  /** Closes the popup, then acts. */
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <Overlay onOpenChange={setOpen} open={open} placement="top-start">
      <OverlayTrigger>
        <button
          aria-label={`${username}: user menu`}
          className={
            compact
              ? "vuuExplorerUser-trigger vuuExplorerUser-trigger-compact"
              : "vuuExplorerUser-trigger"
          }
          type="button"
        >
          {/* 1.5, as --vuuExplorerNav-avatarSize in explorer.css. */}
          <Avatar name={username} size={compact ? 1 : 1.5} />
          {compact ? null : (
            <Identity serverLabel={serverLabel} username={username} />
          )}
        </button>
      </OverlayTrigger>
      <OverlayPanel aria-label="User menu" className="vuuExplorerUser-panel">
        <OverlayPanelContent>
          <div className="vuuExplorerUser-header">
            <Avatar name={username} size={2} />
            <Identity
              serverLabel={serverLabel}
              serverUrl={serverUrl}
              username={username}
            />
          </div>
          {onColourModeChange ? (
            <div className="vuuExplorerUser-section">
              <Text color="secondary" styleAs="label">
                Appearance
              </Text>
              <ToggleButtonGroup
                aria-label="Appearance"
                className="vuuExplorerUser-modes"
                onChange={(evt: SyntheticEvent<HTMLButtonElement>) =>
                  onColourModeChange(evt.currentTarget.value as ColourMode)
                }
                value={colourMode}
              >
                {COLOUR_MODES.map(({ label, mode }) => (
                  <ToggleButton key={mode} value={mode}>
                    {label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </div>
          ) : null}
          {savedState.available ? (
            <div className="vuuExplorerUser-section">
              <MenuButton
                endAdornment={
                  savedText ? (
                    <Text color="secondary" styleAs="label">
                      {savedText}
                    </Text>
                  ) : null
                }
                icon="history"
                onClick={choose(() => savedState.open())}
              >
                Saved state
              </MenuButton>
            </div>
          ) : null}
          {otherServers.length > 0 && onSwitchServer ? (
            <div className="vuuExplorerUser-section">
              <Text color="secondary" styleAs="label">
                Switch server
              </Text>
              {otherServers.map(({ id, label }) => (
                <MenuButton
                  icon="link"
                  key={id}
                  onClick={choose(() => onSwitchServer(id))}
                >
                  {label}
                </MenuButton>
              ))}
            </div>
          ) : null}
          {onLogout ? (
            <div className="vuuExplorerUser-section">
              <MenuButton onClick={choose(onLogout)}>Log out</MenuButton>
            </div>
          ) : null}
        </OverlayPanelContent>
      </OverlayPanel>
    </Overlay>
  );
};
