import {
  Menu,
  MenuGroup,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  Text,
} from "@salt-ds/core";
import { useSavedStateDialog } from "@vuu-ui/core";
import { Icon, IconButton } from "@vuu-ui/vuu-ui-controls";

export type ColourMode = "light" | "dark" | "system";

const COLOUR_MODES: { label: string; mode: ColourMode }[] = [
  { label: "Light", mode: "light" },
  { label: "Dark", mode: "dark" },
  { label: "System", mode: "system" },
];

const initialsOf = (username: string) =>
  username
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

export interface ExplorerUserMenuProps {
  /** The colour mode chosen. With onColourModeChange, the menu offers it. */
  colourMode?: ColourMode;
  /** Shows the avatar alone, as the trigger. */
  compact?: boolean;
  onColourModeChange?: (mode: ColourMode) => void;
  onLogout?: () => void;
  username: string;
}

/**
 * The signed-in user, at the foot of the side panel: their avatar and name,
 * and a menu with the colour mode, Saved state and Log out.
 */
export const ExplorerUserMenu = ({
  colourMode,
  compact = false,
  onColourModeChange,
  onLogout,
  username,
}: ExplorerUserMenuProps) => {
  const avatar = (
    <span aria-hidden className="vuuExplorerUser-avatar">
      {initialsOf(username)}
    </span>
  );
  const savedState = useSavedStateDialog();
  const hasMenu =
    onColourModeChange !== undefined ||
    onLogout !== undefined ||
    savedState.available;
  const menu = hasMenu ? (
    <Menu>
      <MenuTrigger>
        {compact ? (
          <button
            aria-label={`${username}: user menu`}
            className="vuuExplorerUser-avatarButton"
            type="button"
          >
            {avatar}
          </button>
        ) : (
          <IconButton
            appearance="transparent"
            aria-label={`${username}: user menu`}
            icon="more-horiz"
            sentiment="neutral"
          />
        )}
      </MenuTrigger>
      <MenuPanel>
        {onColourModeChange ? (
          <MenuGroup label="Appearance">
            {COLOUR_MODES.map(({ label, mode }) => (
              <MenuItem
                aria-checked={mode === colourMode}
                key={mode}
                onClick={() => onColourModeChange(mode)}
                role="menuitemradio"
              >
                <span className="vuuExplorerUser-check">
                  {mode === colourMode ? <Icon name="tick" /> : null}
                </span>
                {label}
              </MenuItem>
            ))}
          </MenuGroup>
        ) : null}
        {savedState.available ? (
          <MenuItem onClick={() => savedState.open()}>Saved state…</MenuItem>
        ) : null}
        {onLogout ? <MenuItem onClick={onLogout}>Log out</MenuItem> : null}
      </MenuPanel>
    </Menu>
  ) : null;

  if (compact) {
    return menu ?? avatar;
  }
  return (
    <div className="vuuExplorerUser">
      {avatar}
      <Text className="vuuExplorerUser-name">{username}</Text>
      {menu}
    </div>
  );
};
