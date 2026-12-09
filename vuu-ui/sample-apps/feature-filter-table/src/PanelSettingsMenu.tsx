import { Button, Menu, MenuItem, MenuPanel, MenuTrigger } from "@salt-ds/core";
import { GridLayoutHeaderContribution } from "@vuu-ui/grid-layout";
import { Icon, IconButton } from "@vuu-ui/vuu-ui-controls";
import type { PanelDisplaySettings } from "./usePanelDisplaySettings";

const classBase = "vuuFilterTablePanelSettings";

export interface PanelSettingsMenuProps {
  filterCount: number;
  onChange: (name: keyof PanelDisplaySettings, value: boolean) => void;
  settings: PanelDisplaySettings;
}

const SettingItem = ({
  checked,
  children,
  onToggle,
}: {
  checked: boolean;
  children: string;
  onToggle: () => void;
}) => (
  <MenuItem aria-checked={checked} onClick={onToggle} role="menuitemcheckbox">
    <Icon
      className={`${classBase}-check`}
      name="tick"
      style={{ visibility: checked ? "visible" : "hidden" }}
    />
    {children}
  </MenuItem>
);

const filtersApplied = (count: number) =>
  `${count} ${count === 1 ? "filter" : "filters"} applied`;

/**
 * The panel header's settings menu, and, while the filter bar is hidden, a
 * button showing the number of filters applied that shows the bar again.
 * Rendered only when the feature is hosted in a GridLayout item.
 */
export const PanelSettingsMenu = ({
  filterCount,
  onChange,
  settings: { showFilterBar, showFooter },
}: PanelSettingsMenuProps) => (
  <GridLayoutHeaderContribution className={classBase}>
    {!showFilterBar && filterCount > 0 ? (
      <Button
        appearance="transparent"
        aria-label={`${filtersApplied(filterCount)}, show the filter bar`}
        className={`${classBase}-filterCount`}
        onClick={() => onChange("showFilterBar", true)}
        sentiment="neutral"
      >
        <Icon name="filter" />
        {filterCount}
      </Button>
    ) : null}
    <Menu>
      <MenuTrigger>
        <IconButton
          appearance="transparent"
          aria-label="Panel settings"
          icon="settings"
          sentiment="neutral"
        />
      </MenuTrigger>
      <MenuPanel>
        <SettingItem
          checked={showFilterBar}
          onToggle={() => onChange("showFilterBar", !showFilterBar)}
        >
          Show filter bar
        </SettingItem>
        <SettingItem
          checked={showFooter}
          onToggle={() => onChange("showFooter", !showFooter)}
        >
          Show footer
        </SettingItem>
      </MenuPanel>
    </Menu>
  </GridLayoutHeaderContribution>
);
