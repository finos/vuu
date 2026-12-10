import { Text } from "@salt-ds/core";
import { ContextPanelColumnsPicker } from "@vuu-ui/vuu-filters";
import {
  ConfigPanelTab,
  type ColumnModel,
  ColumnPicker,
  type ColumnSetModel,
  TabbedConfigPanel,
  useColumnSetsState,
} from "@vuu-ui/vuu-table-extras";
import type { ItemDescriptor } from "@vuu-ui/vuu-ui-controls";

const classBase = "vuuFilterTableColumnsPanel";

const toItems = (names: readonly string[], items: readonly ItemDescriptor[]) =>
  names
    .map((name) => items.find((item) => item.name === name))
    .filter((item): item is ItemDescriptor => item !== undefined);

export interface ColumnsPanelProps {
  columnModel: ColumnModel;
  columnSetModel: ColumnSetModel;
  /** The quick filter fields in view now (read when the set changes). */
  getQuickFilterColumns: () => string[];
  onChangeQuickFilterColumns: (columns: string[]) => void;
  /** Every field a quick filter can be on, shown as a column or not. */
  quickFilterItems: ItemDescriptor[];
}

/**
 * The panel's column picker, for the context panel, with a second tab for
 * the quick filters of the column set in view. A field can be a quick filter
 * without being a column. Both tabs follow the column set in view.
 */
export const ColumnsPanel = ({
  columnModel,
  columnSetModel,
  getQuickFilterColumns,
  onChangeQuickFilterColumns,
  quickFilterItems,
}: ColumnsPanelProps) => {
  // Context panel content is not re-rendered by its host: follow the sets.
  const { activeColumnSet } = useColumnSetsState(columnSetModel);

  return (
    <TabbedConfigPanel
      className={classBase}
      defaultValue="columns"
      tabListLabel="Columns and quick filters"
    >
      <ConfigPanelTab
        className={`${classBase}-panel`}
        label="Columns"
        value="columns"
      >
        <ColumnPicker
          columnModel={columnModel}
          columnSetModel={columnSetModel}
        />
      </ConfigPanelTab>
      <ConfigPanelTab
        className={`${classBase}-panel`}
        label="Quick filters"
        value="quickFilters"
      >
        <Text className={`${classBase}-note`} styleAs="label">
          {activeColumnSet
            ? `The quick filters of ${activeColumnSet}: switching column sets switches them too. A field need not be a column.`
            : "The quick filters in view. A field need not be a column."}
        </Text>
        <ContextPanelColumnsPicker
          allItems={quickFilterItems}
          className={`${classBase}-quickFilters`}
          defaultSelectedItems={toItems(
            getQuickFilterColumns(),
            quickFilterItems,
          )}
          itemTypeName="field"
          // The picker holds its own selection: start again for another set.
          key={activeColumnSet ?? ""}
          onChangeColumns={onChangeQuickFilterColumns}
          resetColumns={[]}
        />
      </ConfigPanelTab>
    </TabbedConfigPanel>
  );
};
