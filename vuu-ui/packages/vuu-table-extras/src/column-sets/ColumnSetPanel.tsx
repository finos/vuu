import {
  Button,
  Dropdown,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
  Menu,
  MenuItem,
  MenuPanel,
  MenuTrigger,
  Option,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { ColumnModel } from "@vuu-ui/vuu-table";
import { IconButton } from "@vuu-ui/vuu-ui-controls";
import cx from "clsx";
import {
  type HTMLAttributes,
  type KeyboardEvent,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ColumnPicker,
  type ColumnPickerProps,
} from "../column-picker/ColumnPicker";
import {
  ConfigPanelTab,
  TabbedConfigPanel,
} from "../tabbed-config-panel/TabbedConfigPanel";
import { type ColumnSetModel, getColumnSetNameError } from "./ColumnSetModel";
import { ColumnSetNamePrompt, DeleteColumnSetPrompt } from "./ColumnSetPrompts";
import { QuickFilterPicker } from "./QuickFilterPicker";
import { useColumnSetsState } from "./useColumnSetModel";

import columnSetPanelCss from "./ColumnSetPanel.css";

const classBase = "vuuColumnSetPanel";

type PromptType = "delete" | "rename" | "save-as";

const plural = (count: number, singular: string) =>
  `${count} ${singular}${count === 1 ? "" : "s"}`;

/** The columns in view, re-rendering as they change. */
const useSelectedColumns = (columnModel: ColumnModel) =>
  useSyncExternalStore(
    (onStoreChange) => {
      columnModel.on("change", onStoreChange);
      return () => columnModel.removeListener("change", onStoreChange);
    },
    () => columnModel.selectedColumns,
  );

export interface ColumnSetPanelProps
  extends Pick<ColumnPickerProps, "onSelectionChange" | "selected">,
    HTMLAttributes<HTMLDivElement> {
  columnSetModel: ColumnSetModel;
  /**
   * Show a Quick filters tab, beside the columns, to pick the quick filter
   * fields of the column set in view. For a grid with quick filters. Default
   * false.
   */
  quickFilters?: boolean;
}

/**
 * The columns in view, and the column sets of a grid, for a context panel.
 *
 * - With no column set saved, the panel is the column picker, with 'Save as
 *   column set…'.
 * - Once a set is saved, the panel names the set in view, as a dropdown that
 *   switches sets when there are several. New begins a set from every column,
 *   and a menu renames, duplicates or deletes the set in view.
 * - Edits are made to the set in view: Save keeps them, Revert restores the
 *   set as last saved. 'Save as new…' saves what is in view as another set.
 *
 * Styled with:
 *
 * - `--vuuColumnSetPanel-background` (default the primary container
 *   background)
 * - `--vuuColumnSetPanel-separator-color` (default the tertiary separable
 *   border color), between the panel's sections
 */
export const ColumnSetPanel = ({
  className,
  columnSetModel,
  onSelectionChange,
  quickFilters = false,
  selected,
  ...htmlAttributes
}: ColumnSetPanelProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-column-set-panel",
    css: columnSetPanelCss,
    window: targetWindow,
  });

  const { activeColumnSet: activeName, columnSets } =
    useColumnSetsState(columnSetModel);
  const { columnModel, isModified, isNewColumnSet } = columnSetModel;
  const selectedColumns = useSelectedColumns(columnModel);
  const quickFilterCount = columnSetModel.quickFilterColumns?.length ?? 0;
  const labelId = useId();

  const [prompt, setPrompt] = useState<PromptType>();
  const [newName, setNewName] = useState("");
  const newNameError = newName.trim()
    ? getColumnSetNameError(newName, columnSets)
    : undefined;
  const canSaveNew = newName.trim() !== "" && newNameError === undefined;

  const startNew = () => {
    setNewName("");
    columnSetModel.startNewColumnSet();
  };

  const saveNew = () => {
    if (canSaveNew) {
      columnSetModel.saveAs(newName);
    }
  };

  const handleNewNameKeyDown = (evt: KeyboardEvent<HTMLInputElement>) => {
    if (evt.key === "Enter") {
      evt.preventDefault();
      saveNew();
    } else if (evt.key === "Escape") {
      evt.preventDefault();
      evt.stopPropagation();
      columnSetModel.cancelNewColumnSet();
    }
  };

  const columnPicker = (
    <ColumnPicker
      className={`${classBase}-columnPicker`}
      columnModel={columnModel}
      onSelectionChange={onSelectionChange}
      selected={selected}
    />
  );

  const saveAsHelperText = quickFilters
    ? `Saves the ${plural(selectedColumns.length, "column")} and ${plural(quickFilterCount, "quick filter")} in view.`
    : `Saves the ${plural(selectedColumns.length, "column")} in view.`;

  const renderSetBar = () => {
    if (isNewColumnSet) {
      return (
        <FormField
          className={`${classBase}-bar`}
          necessity="asterisk"
          validationStatus={newNameError ? "error" : undefined}
        >
          <FormFieldLabel>Column set name</FormFieldLabel>
          <Input
            inputProps={{
              "aria-required": true,
              autoComplete: "off",
              autoFocus: true,
              onChange: (evt) => setNewName(evt.target.value),
              onKeyDown: handleNewNameKeyDown,
              required: true,
              spellCheck: false,
            }}
            placeholder="New column set"
            value={newName}
          />
          {newNameError ? (
            <FormFieldHelperText>{newNameError}</FormFieldHelperText>
          ) : null}
        </FormField>
      );
    } else if (columnSets.length > 0) {
      return (
        <div className={`${classBase}-bar`}>
          <span className={`${classBase}-label`} id={labelId}>
            Column set
          </span>
          <div className={`${classBase}-line`}>
            {columnSets.length === 1 && activeName ? (
              <span
                aria-labelledby={labelId}
                className={`${classBase}-name`}
                role="status"
              >
                {activeName}
              </span>
            ) : (
              <Dropdown<string>
                aria-labelledby={labelId}
                bordered
                className={`${classBase}-dropdown`}
                onSelectionChange={(_evt, [name]) => {
                  if (name) columnSetModel.setActiveColumnSet(name);
                }}
                placeholder="No column set"
                selected={activeName ? [activeName] : []}
                value={activeName ?? ""}
              >
                {columnSets.map(({ name }) => (
                  <Option key={name} value={name} />
                ))}
              </Dropdown>
            )}
            <Button
              appearance="bordered"
              onClick={startNew}
              sentiment="neutral"
            >
              New
            </Button>
            {activeName ? (
              <Menu placement="bottom-end">
                <MenuTrigger>
                  <IconButton
                    appearance="bordered"
                    aria-label="Column set actions"
                    icon="more-horiz"
                    sentiment="neutral"
                  />
                </MenuTrigger>
                <MenuPanel>
                  <MenuItem onClick={() => setPrompt("rename")}>
                    Rename…
                  </MenuItem>
                  <MenuItem
                    onClick={() => columnSetModel.duplicate(activeName)}
                  >
                    Duplicate
                  </MenuItem>
                  <MenuItem onClick={() => setPrompt("delete")}>
                    Delete…
                  </MenuItem>
                </MenuPanel>
              </Menu>
            ) : null}
          </div>
        </div>
      );
    }
  };

  const renderFooter = () => {
    if (isNewColumnSet) {
      return (
        <>
          <Button
            appearance="bordered"
            className={`${classBase}-revert`}
            onClick={() => columnSetModel.cancelNewColumnSet()}
            sentiment="neutral"
          >
            Cancel
          </Button>
          <Button
            appearance="solid"
            disabled={!canSaveNew}
            onClick={saveNew}
            sentiment="accented"
          >
            Save
          </Button>
        </>
      );
    } else if (columnSets.length === 0) {
      return (
        <Button
          appearance="bordered"
          onClick={() => setPrompt("save-as")}
          sentiment="neutral"
        >
          Save as column set…
        </Button>
      );
    } else {
      return (
        <>
          <Button
            appearance="bordered"
            className={`${classBase}-revert`}
            disabled={!isModified}
            onClick={() => columnSetModel.revertToSaved()}
            sentiment="neutral"
          >
            Revert
          </Button>
          <Button
            appearance="bordered"
            onClick={() => setPrompt("save-as")}
            sentiment="neutral"
          >
            Save as new…
          </Button>
          <Button
            appearance="solid"
            disabled={!isModified}
            onClick={() => columnSetModel.save()}
            sentiment="accented"
          >
            Save
          </Button>
        </>
      );
    }
  };

  const closePrompt = () => setPrompt(undefined);

  return (
    <div {...htmlAttributes} className={cx(classBase, className)}>
      {renderSetBar()}
      {quickFilters ? (
        <div className={`${classBase}-lists`}>
          <TabbedConfigPanel
            defaultValue="columns"
            tabListLabel="Columns and quick filters"
          >
            <ConfigPanelTab
              label={`Columns · ${selectedColumns.length}`}
              value="columns"
            >
              {columnPicker}
            </ConfigPanelTab>
            <ConfigPanelTab
              label={`Quick filters · ${quickFilterCount}`}
              value="quick-filters"
            >
              <QuickFilterPicker
                columnSetModel={columnSetModel}
                selectedColumns={selectedColumns}
              />
            </ConfigPanelTab>
          </TabbedConfigPanel>
        </div>
      ) : (
        <div className={`${classBase}-lists`}>{columnPicker}</div>
      )}
      <div className={`${classBase}-footer`}>{renderFooter()}</div>
      {prompt === "save-as" ? (
        <ColumnSetNamePrompt
          confirmLabel="Save"
          helperText={saveAsHelperText}
          onClose={closePrompt}
          onConfirm={(name) => columnSetModel.saveAs(name)}
          title={
            columnSets.length === 0
              ? "Save as column set"
              : "Save as new column set"
          }
          validate={(name) => getColumnSetNameError(name, columnSets)}
        />
      ) : null}
      {prompt === "rename" && activeName ? (
        <ColumnSetNamePrompt
          confirmLabel="Rename"
          initialName={activeName}
          onClose={closePrompt}
          onConfirm={(name) => columnSetModel.rename(activeName, name)}
          title={`Rename ${activeName}`}
          validate={(name) =>
            getColumnSetNameError(name, columnSets, activeName)
          }
        />
      ) : null}
      {prompt === "delete" && activeName ? (
        <DeleteColumnSetPrompt
          name={activeName}
          onClose={closePrompt}
          onConfirm={() => columnSetModel.delete(activeName)}
        />
      ) : null}
    </div>
  );
};
