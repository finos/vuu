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
  type MouseEvent,
  useEffect,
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
import { ColumnSettingsForm } from "./ColumnSettingsForm";
import { MultiColumnSettingsForm } from "./MultiColumnSettingsForm";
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
 * - Column settings, a tab beside the columns, sets a column's label,
 *   width, alignment, pin and formatting. Clicking a column name opens it.
 *   Ctrl/Cmd or Shift click selects several columns, to set what they
 *   share together.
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
  const [tab, setTab] = useState("columns");
  const [settingsColumns, setSettingsColumns] = useState<string[]>();
  const columnsInSettings =
    settingsColumns && settingsColumns.length > 0
      ? settingsColumns
      : selectedColumns.slice(0, 1).map(({ name }) => name);
  // Columns selected in the list, with Ctrl/Cmd or Shift click, to edit
  // together.
  const [marked, setMarked] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string>();

  // The columns whose settings are shown are highlighted in the table.
  const highlighted =
    tab === "column-settings" ? columnsInSettings.join("\t") : "";
  useEffect(() => {
    columnSetModel.highlightColumns(highlighted ? highlighted.split("\t") : []);
  }, [columnSetModel, highlighted]);
  useEffect(() => () => columnSetModel.highlightColumns([]), [columnSetModel]);

  const openColumnSettings = (names: string[]) => {
    setSettingsColumns(names);
    setTab("column-settings");
  };

  /** The column names in list order: those in view, then the others. */
  const listOrder = () => {
    const inView = selectedColumns.map(({ name }) => name);
    return inView.concat(
      columnModel.allColumns
        .map(({ name }) => name)
        .filter((name) => !inView.includes(name)),
    );
  };

  const handleClickColumn = (name: string, evt: MouseEvent) => {
    if (evt.shiftKey && anchor) {
      const order = listOrder();
      const [from, to] = [order.indexOf(anchor), order.indexOf(name)].sort(
        (a, b) => a - b,
      );
      const range = order.slice(from, to + 1);
      setMarked((current) => [
        ...current,
        ...range.filter((n) => !current.includes(n)),
      ]);
    } else if (evt.metaKey || evt.ctrlKey) {
      setMarked((current) =>
        current.includes(name)
          ? current.filter((n) => n !== name)
          : current.concat(name),
      );
      setAnchor(name);
    } else {
      setMarked([]);
      setAnchor(name);
      openColumnSettings([name]);
    }
  };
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
      markedColumns={marked}
      onClickColumn={handleClickColumn}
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
      // Column settings apply wherever a column is shown; with no set,
      // there is nothing for that tab to save.
      return tab === "column-settings" ? null : (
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

  const footer = renderFooter();

  return (
    <div {...htmlAttributes} className={cx(classBase, className)}>
      {renderSetBar()}
      <div className={`${classBase}-lists`}>
        <TabbedConfigPanel
          onChange={setTab}
          tabListLabel={
            quickFilters ? "Columns, quick filters and settings" : "Columns"
          }
          value={tab}
        >
          <ConfigPanelTab
            label={`Columns · ${selectedColumns.length}`}
            value="columns"
          >
            <div className={`${classBase}-columnsTab`}>
              {marked.length > 0 ? (
                <div className={`${classBase}-selection`} role="status">
                  <span className={`${classBase}-selectionCount`}>
                    {plural(marked.length, "column")} selected
                  </span>
                  <Button
                    appearance="solid"
                    onClick={() => openColumnSettings(marked)}
                    sentiment="accented"
                  >
                    Edit settings
                  </Button>
                  <Button
                    appearance="transparent"
                    onClick={() => setMarked([])}
                    sentiment="neutral"
                  >
                    Clear
                  </Button>
                </div>
              ) : null}
              {columnPicker}
            </div>
          </ConfigPanelTab>
          {quickFilters ? (
            <ConfigPanelTab
              label={`Quick filters · ${quickFilterCount}`}
              value="quick-filters"
            >
              <QuickFilterPicker
                columnSetModel={columnSetModel}
                selectedColumns={selectedColumns}
              />
            </ConfigPanelTab>
          ) : null}
          <ConfigPanelTab
            className={`${classBase}-settingsTab`}
            disabled={columnsInSettings.length === 0}
            label="Column settings"
            value="column-settings"
          >
            {columnsInSettings.length > 1 ? (
              <MultiColumnSettingsForm
                columnNames={columnsInSettings}
                columnSetModel={columnSetModel}
                onChangeColumns={setSettingsColumns}
                selectedColumns={selectedColumns}
              />
            ) : columnsInSettings.length === 1 ? (
              <ColumnSettingsForm
                columnName={columnsInSettings[0]}
                columnSetModel={columnSetModel}
                onChangeColumn={(name) => setSettingsColumns([name])}
                selectedColumns={selectedColumns}
              />
            ) : null}
          </ConfigPanelTab>
        </TabbedConfigPanel>
      </div>
      {footer ? <div className={`${classBase}-footer`}>{footer}</div> : null}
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
