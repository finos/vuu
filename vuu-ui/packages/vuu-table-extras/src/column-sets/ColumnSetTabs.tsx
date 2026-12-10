import { Menu, MenuItem, MenuPanel } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import cx from "clsx";
import { type HTMLAttributes, type KeyboardEvent, useState } from "react";
import { type ColumnSetModel, getColumnSetNameError } from "./ColumnSetModel";
import { ColumnSetNamePrompt, DeleteColumnSetPrompt } from "./ColumnSetPrompts";
import { useColumnSetsState } from "./useColumnSetModel";

import columnSetTabsCss from "./ColumnSetTabs.css";

const classBase = "vuuColumnSetTabs";

type TabMenu = { element: HTMLElement; name: string };

export interface ColumnSetTabsProps extends HTMLAttributes<HTMLDivElement> {
  columnSetModel: ColumnSetModel;
}

/**
 * The column sets of a grid as tabs, for a footer below the grid. Selecting
 * a tab shows its set. A tab's menu, on right-click or Shift+F10, renames, duplicates or
 * deletes its set. Arrow keys move between tabs, showing each set.
 *
 * Styled with:
 *
 * - `--vuuColumnSetTabs-selected-background` (default the primary container
 *   background), the selected tab, which reads as part of the grid above
 */
export const ColumnSetTabs = ({
  className,
  columnSetModel,
  ...htmlAttributes
}: ColumnSetTabsProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-column-set-tabs",
    css: columnSetTabsCss,
    window: targetWindow,
  });

  const { activeColumnSet, columnSets } = useColumnSetsState(columnSetModel);
  const [menu, setMenu] = useState<TabMenu>();
  const [renaming, setRenaming] = useState<string>();
  const [deleting, setDeleting] = useState<string>();
  const names = columnSets.map(({ name }) => name);

  const handleKeyDown = (evt: KeyboardEvent<HTMLDivElement>) => {
    const tab = evt.target as HTMLButtonElement;
    if (tab.getAttribute("role") !== "tab") return;
    if ((evt.shiftKey && evt.key === "F10") || evt.key === "ContextMenu") {
      evt.preventDefault();
      setMenu({ element: tab, name: tab.value });
      return;
    }
    const tabs = Array.from(
      evt.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    const index = tabs.indexOf(tab);
    const nextIndex =
      evt.key === "ArrowRight"
        ? (index + 1) % tabs.length
        : evt.key === "ArrowLeft"
          ? (index - 1 + tabs.length) % tabs.length
          : evt.key === "Home"
            ? 0
            : evt.key === "End"
              ? tabs.length - 1
              : undefined;
    if (nextIndex !== undefined) {
      evt.preventDefault();
      tabs[nextIndex].focus();
      columnSetModel.setActiveColumnSet(tabs[nextIndex].value);
    }
  };

  return (
    <div {...htmlAttributes} className={cx(classBase, className)}>
      {names.length > 0 ? (
        <div
          aria-label="Column sets"
          className={`${classBase}-list`}
          onKeyDown={handleKeyDown}
          role="tablist"
        >
          {names.map((name, index) => {
            const selected = name === activeColumnSet;
            return (
              <button
                aria-selected={selected}
                className={cx(`${classBase}-tab`, {
                  [`${classBase}-tab-selected`]: selected,
                })}
                key={name}
                onClick={() => columnSetModel.setActiveColumnSet(name)}
                onContextMenu={(evt) => {
                  evt.preventDefault();
                  setMenu({ element: evt.currentTarget, name });
                }}
                role="tab"
                tabIndex={
                  selected || (activeColumnSet === undefined && index === 0)
                    ? 0
                    : -1
                }
                type="button"
                value={name}
              >
                {name}
              </button>
            );
          })}
        </div>
      ) : null}
      <Menu
        getVirtualElement={() => menu?.element ?? null}
        onOpenChange={(open) => {
          if (!open) setMenu(undefined);
        }}
        open={menu !== undefined}
        placement="top-start"
      >
        <MenuPanel>
          {menu ? (
            <>
              <MenuItem onClick={() => setRenaming(menu.name)}>
                Rename…
              </MenuItem>
              <MenuItem onClick={() => columnSetModel.duplicate(menu.name)}>
                Duplicate
              </MenuItem>
              <MenuItem onClick={() => setDeleting(menu.name)}>
                Delete…
              </MenuItem>
            </>
          ) : null}
        </MenuPanel>
      </Menu>
      {renaming ? (
        <ColumnSetNamePrompt
          confirmLabel="Rename"
          initialName={renaming}
          onClose={() => setRenaming(undefined)}
          onConfirm={(name) => columnSetModel.rename(renaming, name)}
          title={`Rename ${renaming}`}
          validate={(name) =>
            getColumnSetNameError(name, columnSetModel.columnSets, renaming)
          }
        />
      ) : null}
      {deleting ? (
        <DeleteColumnSetPrompt
          name={deleting}
          onClose={() => setDeleting(undefined)}
          onConfirm={() => columnSetModel.delete(deleting)}
        />
      ) : null}
    </div>
  );
};
