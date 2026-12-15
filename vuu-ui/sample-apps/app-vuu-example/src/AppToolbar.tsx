import { Button, type Mode, Switch, Text } from "@salt-ds/core";

export interface AppToolbarProps {
  logout: () => void;
  onToggleThemeMode: () => void;
  themeMode: Mode;
  username: string;
}

export const AppToolbar = ({
  logout,
  onToggleThemeMode,
  themeMode,
  username,
}: AppToolbarProps) => (
  <>
    <Switch
      checked={themeMode === "dark"}
      label="Dark mode"
      onChange={onToggleThemeMode}
    />
    <Text color="secondary">{username}</Text>
    <Button appearance="transparent" onClick={logout} sentiment="neutral">
      Log out
    </Button>
  </>
);
