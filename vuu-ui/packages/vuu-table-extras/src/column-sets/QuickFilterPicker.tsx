import { Checkbox, Tag } from "@salt-ds/core";
import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import {
  type AvailableListItemProps,
  Icon,
  type ItemDescriptor,
  ItemPicker,
  ItemPickerAvailableListItem,
  ItemPickerSelectedListItem,
  type SelectedListItemProps,
} from "@vuu-ui/vuu-ui-controls";
import { useCallback, useMemo, useState } from "react";
import type { ColumnSetModel } from "./ColumnSetModel";

const classBase = "vuuQuickFilterPicker";

interface QuickFilterItem extends ItemDescriptor {
  /** True if the field is a column in view. */
  visible: boolean;
}

const isVisible = (item: ItemDescriptor) => (item as QuickFilterItem).visible;

const QuickFilterSelectedItem = (props: SelectedListItemProps) => (
  <ItemPickerSelectedListItem {...props}>
    {isVisible(props.item) ? null : (
      <Tag className={`${classBase}-filterOnly`}>
        filter only
      </Tag>
    )}
  </ItemPickerSelectedListItem>
);

const QuickFilterAvailableItem = (props: AvailableListItemProps) => (
  <ItemPickerAvailableListItem {...props}>
    {isVisible(props.item) ? null : (
      <Icon
        aria-label="Not a visible column"
        className={`${classBase}-hidden`}
        name="eye-off"
        role="img"
        title="Not a visible column"
      />
    )}
  </ItemPickerAvailableListItem>
);

export interface QuickFilterPickerProps {
  columnSetModel: ColumnSetModel;
  /** The columns in view, passed so the picker re-renders as they change. */
  selectedColumns: readonly ColumnDescriptor[];
}

/**
 * Picks the quick filter fields in view, and their order. A field can be a
 * quick filter without being a column in view: it is marked 'filter only'.
 * By default only the columns in view can be added, a checkbox offers every
 * field of the table.
 */
export const QuickFilterPicker = ({
  columnSetModel,
  selectedColumns,
}: QuickFilterPickerProps) => {
  const [onlyColumnsInView, setOnlyColumnsInView] = useState(true);
  const { allColumns } = columnSetModel.columnModel;
  const quickFilterColumns = columnSetModel.quickFilterColumns;

  const items = useMemo<QuickFilterItem[]>(() => {
    const visible = new Set(selectedColumns.map(({ name }) => name));
    return allColumns.map(({ label, name }) => ({
      label,
      name,
      visible: visible.has(name),
    }));
  }, [allColumns, selectedColumns]);

  const selectedItems = useMemo(
    () =>
      (quickFilterColumns ?? [])
        .map((name) => items.find((item) => item.name === name))
        .filter((item): item is QuickFilterItem => item !== undefined),
    [items, quickFilterColumns],
  );

  const availableItems = useMemo(
    () =>
      onlyColumnsInView
        ? items.filter((item) => item.visible || selectedItems.includes(item))
        : items,
    [items, onlyColumnsInView, selectedItems],
  );

  const handleSelectedItemsChange = useCallback(
    (items: readonly ItemDescriptor[]) =>
      columnSetModel.setQuickFilterColumns(items.map(({ name }) => name)),
    [columnSetModel],
  );

  return (
    <ItemPicker
      AvailableListItem={QuickFilterAvailableItem}
      SelectedListItem={QuickFilterSelectedItem}
      allItems={availableItems}
      className={classBase}
      footer={
        <div className={`${classBase}-footer`}>
          <Checkbox
            checked={onlyColumnsInView}
            label="Only columns in view"
            onChange={(evt) => setOnlyColumnsInView(evt.target.checked)}
          />
        </div>
      }
      itemTypeName="quick filter"
      onSelectedItemsChange={handleSelectedItemsChange}
      selectedItems={selectedItems}
    />
  );
};
