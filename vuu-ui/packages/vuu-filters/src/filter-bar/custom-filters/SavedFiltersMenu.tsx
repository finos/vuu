import { Menu, MenuItem, MenuPanel, MenuTrigger } from "@salt-ds/core";
import type { Filter } from "@vuu-ui/vuu-filter-types";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import { type KeyboardEventHandler, useState } from "react";

const classBase = "vuuSavedFiltersMenu";

/** A filter saved by name. */
export type SavedFilter = Filter & { name: string };

export interface SavedFiltersMenuProps {
  /** The table's saved filters, read each time the menu opens. */
  getSavedFilters: () => readonly SavedFilter[];
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  /** A saved filter was chosen. */
  onSelect: (filter: SavedFilter) => void;
}

/**
 * The Saved filters button of the filter bar: lists the table's saved
 * filters, by name, to add to the bar.
 */
export const SavedFiltersMenu = ({
  getSavedFilters,
  onKeyDown,
  onSelect,
}: SavedFiltersMenuProps) => {
  const [savedFilters, setSavedFilters] = useState<readonly SavedFilter[]>([]);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      setSavedFilters(getSavedFilters());
    }
  };

  return (
    <Menu onOpenChange={handleOpenChange} placement="bottom-end">
      <MenuTrigger>
        <IconButton
          aria-label="Saved filters"
          className={classBase}
          data-selectable={false}
          icon="folder"
          onKeyDown={onKeyDown}
          tabIndex={0}
          variant="secondary"
        />
      </MenuTrigger>
      <MenuPanel className={`${classBase}-panel`}>
        {savedFilters.length === 0 ? (
          <MenuItem disabled>No saved filters for this table</MenuItem>
        ) : (
          savedFilters.map((filter) => (
            <MenuItem key={filter.name} onClick={() => onSelect(filter)}>
              {filter.name}
            </MenuItem>
          ))
        )}
      </MenuPanel>
    </Menu>
  );
};
