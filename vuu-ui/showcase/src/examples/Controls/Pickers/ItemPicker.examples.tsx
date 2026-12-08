import { getSchema } from "@vuu-ui/vuu-data-test";
import { ItemDescriptor, ItemPicker, ItemPickerProps } from "@vuu-ui/vuu-ui-controls";
import { ItemTypeName } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useState } from "react";

interface StatefulParentProps {
  initialSelectedItems: ItemDescriptor[];
}

const StatefulParentTemplate = ({
  allItems,
  initialSelectedItems,
  itemTypeName,
  availableItemsHeading,
  layout,
  maxSelections,
  selectedItemsHeading,
}: StatefulParentProps & Pick<ItemPickerProps, 'allItems' | 'availableItemsHeading' | 'layout' | 'itemTypeName' | 'maxSelections' | 'selectedItemsHeading'>) => {
  const [selectedItems, setSelectedItems] = useState(initialSelectedItems);

  const handleSelectedItemsChange = useCallback(
    (newSelectedItems: readonly ItemDescriptor[]) => {
      console.log(
        "handleSelectedItemsChange() called with new item selections: ",
      );
      logItemsToConsole(newSelectedItems);
      setSelectedItems([...newSelectedItems]);
    },
    [],
  );

  function logItemsToConsole(
    selectedItemsToLog: readonly ItemDescriptor[],
  ): void {
    for (let i = 0; i < selectedItemsToLog.length; i++) {
      const item = selectedItemsToLog[i];
      console.log(
        `${item.label ? item.label : item.name}${i < selectedItemsToLog.length - 1 ? ", " : " "}`,
      );
    }
    console.log(`(${selectedItemsToLog.length} items)`);
  }

  return (
    <ItemPicker
      allItems={allItems}
      availableItemsHeading={availableItemsHeading}
      layout={layout}
      selectedItems={selectedItems}
      itemTypeName={itemTypeName}
      onSelectedItemsChange={handleSelectedItemsChange}
      maxSelections={maxSelections}
      selectedItemsHeading={selectedItemsHeading}
      style={{ width: 300, height: 800 }}
    />
  );
};

export const EmptyItemPicker = () => {
  return (
    <StatefulParentTemplate
      allItems={[]}
      initialSelectedItems={[]}
      itemTypeName="pay day"
    />
  );
};

const ItemPickerTemplate = ({
  availableItemsHeading,
  layout,
  selectedItemsHeading,
}: Partial<ItemPickerProps>) => {
  const allItems: ItemDescriptor[] = useMemo(
    () => [
      { name: "account" },
      { name: "algo" },
      { name: "averagePrice", label: "Average price" },
      { name: "ccy" },
      { name: "childCount", label: "Child count" },
      { name: "exchange" },
      { name: "filledQty" },
      { name: "id" },
      { name: "idAsInt" },
      { name: "openQty" },
      { name: "price" },
      { name: "quantity" },
      { name: "ric" },
      { name: "side" },
      { name: "status" },
      { name: "volLimit" },
      { name: "vuuCreatedTimestamp" },
      { name: "vuuUpdatedTimestamp" },
    ],
    [],
  );

  const selectedItems = useMemo(() => allItems.slice(0, 10), [allItems]);

  return (
    <StatefulParentTemplate
      allItems={allItems}
      availableItemsHeading={availableItemsHeading}
      initialSelectedItems={selectedItems}
      layout={layout}
      itemTypeName="column"
      selectedItemsHeading={selectedItemsHeading}
    />
  );
};

export const DefaultItemPicker = () => <ItemPickerTemplate />

export const CustomHeadingsItemPicker = () => (
  <ItemPickerTemplate
    availableItemsHeading="Add columns"
    selectedItemsHeading="Shown columns"
  />
);

export const AvailableFirstItemPicker = () => <ItemPickerTemplate layout="v-available-selected" />

export const ManyItemsItemPicker = () => {
  const schema = getSchema("TwoHundredColumns");

  const allItems: ItemDescriptor[] = useMemo(() => {
    return schema.columns.map((column) => {
      return { name: column.name };
    });
  }, []);

  const selectedItems = useMemo(() => allItems.slice(0, 10), [allItems]);

  return (
    <StatefulParentTemplate
      allItems={allItems}
      initialSelectedItems={selectedItems}
      itemTypeName="column"
    />
  );
};

export const CalculatedColumnPicker = () => {
  const allItems: ItemDescriptor[] = useMemo(
    () => [
      { name: "regularcolumn1", label: "Regular column 1" },
      { name: "regularcolumn2", label: "Regular column 2" },
      { name: "regularcolumn3", label: "Regular column 3" },
      { name: "regularcolumn4", label: "Regular column 4" },
      {
        name: "calculatedcolumn1",
        label: "Calculated column 1",
        icon: "check-check",
      },
      {
        name: "calculatedcolumn2",
        label: "Calculated column 2",
        icon: "check-check",
      },
    ],
    [],
  );

  const selectedItems = useMemo(() => allItems.slice(0, 3), [allItems]);

  return (
    <StatefulParentTemplate
      allItems={allItems}
      initialSelectedItems={selectedItems}
      itemTypeName="column"
    />
  );
};

export const SpecialItemsWithMaxSelection = () => {
  const allItems: ItemDescriptor[] = useMemo(
    () => [
      { name: "caviar", label: "Caviar" },
      { name: "quailEgg", label: "Quail egg" },
      { name: "truffle", label: "Truffle" },
      { name: "foisGras", label: "Fois gras" },
      { name: "haggis", label: "Haggis" },
      { name: "kobeBeef", label: "Kobe beef" },
    ],
    [],
  );

  const selectedItems = useMemo(() => allItems.slice(0, 1), [allItems]);

  const itemTypeName: ItemTypeName = {
    singular: "delicacy",
    plural: "delicacies",
  };

  return (
    <StatefulParentTemplate
      allItems={allItems}
      initialSelectedItems={selectedItems}
      itemTypeName={itemTypeName}
      maxSelections={2}
    />
  );
};

export const MisconfiguredMaxSelection = () => {
  const allItems: ItemDescriptor[] = useMemo(
    () => [
      { name: "regularcolumn1", label: "Regular column 1" },
      { name: "regularcolumn2", label: "Regular column 2" },
      { name: "regularcolumn3", label: "Regular column 3" },
      { name: "regularcolumn4", label: "Regular column 4" },
    ],
    [],
  );

  const selectedItems = useMemo(() => allItems, [allItems]);

  return (
    <StatefulParentTemplate
      allItems={allItems}
      initialSelectedItems={selectedItems}
      itemTypeName={"column"}
      maxSelections={2}
    />
  );
};

export const LabelsDifferFromNames = () => {
  const allItems: ItemDescriptor[] = useMemo(
    () => [
      { name: "stopPrice", label: "Stop Price" },
      { name: "sepRuleID", label: "SMP Rule ID" }, // label and name differ
      { name: "strikePrice", label: "Strike Price" },
      { name: "side", label: "Side" },
      { name: "settlementType" }, // No label
      { name: "price", label: "Price" },
      { name: "volume", label: "QTY" }, // label and name differ
    ],
    [],
  );

  const selectedItems = useMemo(() => [], []);

  return (
    <StatefulParentTemplate
      allItems={allItems}
      initialSelectedItems={selectedItems}
      itemTypeName={"column"}
    />
  );
};

