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
import {
  DataFormattingDefaultsPanel,
  useDataFormattingDefaults,
} from "@vuu-ui/vuu-table-extras";
import {
  usePortalSaveStatus,
  useSavedStateDialog,
  useContextPanel,
  useContextPanelAvailable,
} from "@vuu-ui/core";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useState,
} from "react";

import { LeversPanel } from "./linen/LeversPanel";
import { useLinenLevers } from "./linen/LinenLevers";

export type ColourMode = "light" | "dark" | "system";

const COLOUR_MODES: { label: string; mode: ColourMode }[] = [
  { label: "Light", mode: "light" },
  { label: "Dark", mode: "dark" },
  { label: "System", mode: "system" },
];

/** The themes offered, each named by its own class. */
export type ExplorerTheme = "vuu-theme" | "explorer-theme" | "linen-theme";

const THEMES: { label: string; theme: ExplorerTheme }[] = [
  { label: "Vuu", theme: "vuu-theme" },
  { label: "Salt", theme: "explorer-theme" },
  { label: "Linen", theme: "linen-theme" },
];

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

const hostOf = (url?: string) => {
  try {
    return url ? new URL(url).host : undefined;
  } catch {
    return url;
  }
};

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

/** The defaults panel, kept current with the defaults it changes. */
const DataFormattingDefaultsFromContext = () => {
  const { defaults, onChange } = useDataFormattingDefaults();
  return onChange ? (
    <DataFormattingDefaultsPanel defaults={defaults} onChange={onChange} />
  ) : null;
};

export interface ExplorerUserMenuProps {
  /** The colour mode chosen. With onColourModeChange, the popup offers it. */
  colourMode?: ColourMode;
  /** Shows the avatar alone, as the trigger. */
  compact?: boolean;
  onColourModeChange?: (mode: ColourMode) => void;
  onLogout?: () => void;
  onThemeChange?: (theme: ExplorerTheme) => void;
  /** The name of the Vuu server signed in to. */
  serverLabel?: string;
  /** The Vuu server's websocket url, shown in the popup. */
  serverUrl?: string;
  /** The theme chosen. With onThemeChange, the popup offers it. */
  theme?: ExplorerTheme;
  username: string;
}

/**
 * The signed-in user, at the foot of the side panel. Their avatar opens a
 * popup with who and where they are signed in, the colour mode and theme, with
 * Adjust theme for Linen, Default data formatting, Saved state, and Log out. To sign in to another Vuu server, the user logs out.
 */
export const ExplorerUserMenu = ({
  colourMode,
  compact = false,
  onColourModeChange,
  onLogout,
  onThemeChange,
  serverLabel,
  serverUrl,
  theme,
  username,
}: ExplorerUserMenuProps) => {
  const [open, setOpen] = useState(false);
  const savedState = useSavedStateDialog();
  const showContextPanel = useContextPanel();
  const contextPanelAvailable = useContextPanelAvailable();
  const { onChange: onChangeDefaults } = useDataFormattingDefaults();
  const savedText = useSavedText();
  const linenLevers = useLinenLevers();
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
          <Avatar name={username} size={compact ? 1 : 1.5} />
          {compact ? null : (
            <>
              <Identity
                serverLabel={serverLabel ?? hostOf(serverUrl)}
                username={username}
              />
              <Icon className="vuuExplorerUser-triggerIcon" name="more-vert" />
            </>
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
          {onThemeChange ? (
            <div className="vuuExplorerUser-section">
              <Text color="secondary" styleAs="label">
                Theme
              </Text>
              <ToggleButtonGroup
                aria-label="Theme"
                className="vuuExplorerUser-modes"
                onChange={(evt: SyntheticEvent<HTMLButtonElement>) =>
                  onThemeChange(evt.currentTarget.value as ExplorerTheme)
                }
                value={theme}
              >
                {THEMES.map(({ label, theme: value }) => (
                  <ToggleButton key={value} value={value}>
                    {label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              {contextPanelAvailable && linenLevers ? (
                <MenuButton
                  onClick={choose(() =>
                    showContextPanel(<LeversPanel />, "Adjust theme"),
                  )}
                >
                  Adjust theme…
                </MenuButton>
              ) : null}
            </div>
          ) : null}
          {contextPanelAvailable && onChangeDefaults ? (
            <div className="vuuExplorerUser-section">
              <MenuButton
                icon="settings"
                onClick={choose(() =>
                  showContextPanel(
                    <DataFormattingDefaultsFromContext />,
                    "Default data formatting",
                  ),
                )}
              >
                Default data formatting…
              </MenuButton>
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
