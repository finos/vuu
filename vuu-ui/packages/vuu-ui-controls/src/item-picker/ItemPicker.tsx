import {
  Input,
  ListBox,
  type ListBoxProps,
  Option,
  type OptionProps,
} from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import { type ItemTypeName, pluralForm, singularForm } from "@vuu-ui/vuu-utils";
import {
  applyHighlighting,
  DragDropProvider,
  useSortable,
} from "@vuu-ui/vuu-utils/react";
import cx from "clsx";
import {
  type ComponentType,
  type ForwardedRef,
  forwardRef,
  type HTMLAttributes,
  type MouseEvent,
  type MouseEventHandler,
  type ReactNode,
  type RefCallback,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { Icon, IconButton } from "../icon-button";
import {
  getItemLabel,
  type ItemDescriptor,
  type ItemPickerHookProps,
  useItemPicker,
} from "./useItemPicker";

import itemPickerCss from "./ItemPicker.css";

const classBase = "vuuItemPicker";

export const classBaseListItem = "vuuItemPickerListItem";

export type ItemPickerLayout = "v-available-selected" | "v-selected-available";

export interface ItemPickerProps
  extends ItemPickerHookProps,
    HTMLAttributes<HTMLDivElement>,
    Pick<ListBoxProps<ItemDescriptor>, "selected" | "onSelectionChange"> {
  /**
   * Renders each item in the available list. Defaults to a label with an
   * add button.
   */
  AvailableListItem?: ComponentType<AvailableListItemProps>;
  /**
   * Renders each item in the selected list. Defaults to a sortable label
   * with a remove button.
   */
  SelectedListItem?: ComponentType<SelectedListItemProps>;
  /**
   * Heading of the available items list, in place of the item count.
   */
  availableItemsHeading?: ReactNode;
  /**
   * Content shown below the lists, which does not scroll with them.
   */
  footer?: ReactNode;
  /**
   * Content shown above the search input.
   */
  header?: ReactNode;
  /**
   * Used in the search placeholder and list headings. Default "Item".
   */
  itemTypeName?: ItemTypeName;
  /**
   * Invoked when the label of an item is clicked. With it, each label is a
   * link-styled button, e.g. to open the item's settings.
   */
  onClickItemLabel?: (name: string, evt: MouseEvent<HTMLButtonElement>) => void;
  /**
   * Names of items to show as marked, e.g. those selected to edit together.
   */
  markedItems?: readonly string[];
  /**
   * Order of the selected and available lists. Default
   * "v-selected-available", selected items first.
   */
  layout?: ItemPickerLayout;
  /**
   * Render the search input in a form element. Set false when the
   * ItemPicker is inside another form, forms cannot be nested. Default true.
   */
  searchForm?: boolean;
  /**
   * Heading of the selected items list, in place of the item count.
   */
  selectedItemsHeading?: ReactNode;
}

const searchIcon = <Icon name="search" />;
const NO_SELECTION: ItemDescriptor[] = [] as const;

const useSorting = (id: string, index: number) => {
  const { handleRef: sortableHandleRef, ref: sortableRef } = useSortable({
    id,
    index,
  });

  const [handleRef, ref] = useMemo(() => {
    return [sortableHandleRef, sortableRef];
  }, [sortableHandleRef, sortableRef]);

  return {
    handleRef,
    ref,
  };
};

/**
 * The label of an item: text or, with onClick, a link-styled button.
 */
const ItemLabel = ({
  label,
  onClick,
}: {
  label: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) =>
  onClick ? (
    <button
      className={`${classBase}-textButton`}
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      type="button"
    >
      <span className={`${classBase}-text`}>{label}</span>
      <Icon className={`${classBase}-textButtonIcon`} name="chevron-right" />
    </button>
  ) : (
    <span className={`${classBase}-text`}>{label}</span>
  );

export interface SelectedListItemProps extends OptionProps {
  /** Shown after the label, before the remove button. */
  children?: ReactNode;
  index: number;
  item: ItemDescriptor;
  /** Shown as marked, e.g. selected to edit with others. */
  marked?: boolean;
  /** With it, the label is a button. */
  onClickLabel?: MouseEventHandler<HTMLButtonElement>;
  onRemove: MouseEventHandler<HTMLButtonElement>;
  searchPattern?: Lowercase<string>;
}

/**
 * The default item of the selected list: a drag handle, the label and a
 * remove button. A custom SelectedListItem can render it, with children to
 * show after the label.
 */
export const ItemPickerSelectedListItem = ({
  children,
  className: classNameProp,
  index,
  item,
  marked = false,
  onClickLabel,
  onRemove,
  searchPattern = "",
  ...optionProps
}: SelectedListItemProps) => {
  const { handleRef, ref } = useSorting(item.name, index);
  const value = getItemLabel(item as ItemDescriptor);
  const valueWithHighlighting = applyHighlighting(value, searchPattern);

  const handleRemoveButtonClick = useCallback<
    MouseEventHandler<HTMLButtonElement>
  >(
    (e) => {
      e.stopPropagation();
      onRemove?.(e);
    },
    [onRemove],
  );

  return (
    <Option
      {...optionProps}
      className={cx(classNameProp, classBaseListItem, {
        [`${classBaseListItem}-marked`]: marked,
      })}
      data-marked={marked || undefined}
      data-name={item.name}
      ref={ref}
    >
      <IconButton
        data-embedded
        appearance="transparent"
        icon="draggable"
        ref={handleRef}
        size={16}
      />
      {item.icon ? <Icon name={item.icon} key="icon" /> : null}
      <ItemLabel label={valueWithHighlighting} onClick={onClickLabel} />
      {children}
      <IconButton
        className={`${classBaseListItem}-action`}
        data-embedded
        appearance="transparent"
        icon="cross"
        onClick={handleRemoveButtonClick}
        size={16}
      />
    </Option>
  );
};

export interface AvailableListItemProps extends OptionProps {
  /** Shown after the label, before the add button. */
  children?: ReactNode;
  index: number;
  item: ItemDescriptor;
  /** Shown as marked, e.g. selected to edit with others. */
  marked?: boolean;
  /** With it, the label is a button. */
  onClickLabel?: MouseEventHandler<HTMLButtonElement>;
  onAdd: MouseEventHandler<HTMLButtonElement>;
  searchPattern?: Lowercase<string>;
}

/**
 * The default item of the available list: the label and an add button. A
 * custom AvailableListItem can render it, with children to show after the
 * label.
 */
export const ItemPickerAvailableListItem = ({
  children,
  className: classNameProp,
  index,
  item,
  marked = false,
  onAdd,
  onClickLabel,
  searchPattern = "",
  disabled,
  ...optionProps
}: AvailableListItemProps) => {
  const value = getItemLabel(item as ItemDescriptor);
  const valueWithHighlighting = applyHighlighting(value, searchPattern);

  return (
    <Option
      {...optionProps}
      className={cx(classNameProp, classBaseListItem, {
        [`${classBaseListItem}-marked`]: marked,
      })}
      data-marked={marked || undefined}
      data-name={item.name}
      disabled={disabled}
    >
      <ItemLabel label={valueWithHighlighting} onClick={onClickLabel} />
      {children}
      <IconButton
        className={`${classBaseListItem}-action`}
        data-embedded
        appearance="transparent"
        icon="plus"
        onClick={onAdd}
        size={16}
        disabled={disabled}
      />
    </Option>
  );
};

const getOptionName = (option?: HTMLElement) => {
  if (option) {
    const { name } = option.dataset;
    if (name) {
      return name;
    }
  }
  throw Error("[ItemPicker] list option has no data-name");
};

/** Generic controlled component that displays items in a 'picker' that are available to search, select, reorder or deselect.
 * As input props, all available items, currently selected items, search text and callback functions for changes in selected items and search text
 * must be supplied by the client.
 */
export const ItemPicker = forwardRef(function ItemPicker(
  {
    AvailableListItem = ItemPickerAvailableListItem,
    availableItemsHeading: availableItemsHeadingProp,
    SelectedListItem = ItemPickerSelectedListItem,
    className,
    footer,
    header,
    itemTypeName = "Item",
    searchForm = true,
    allItems,
    layout = "v-selected-available",
    selectedItems,
    maxSelections,
    markedItems,
    onClickItemLabel,
    onSelectedItemsChange,
    onSelectionChange,
    selected = NO_SELECTION,
    selectedItemsHeading: selectedItemsHeadingProp,
    ...htmlAttributes
  }: ItemPickerProps,
  forwardedRef: ForwardedRef<HTMLDivElement>,
) {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-item-picker",
    css: itemPickerCss,
    window: targetWindow,
  });

  /**
   * Focuses the search input shortly after mount, unless focus has moved in
   * the meantime: a control the user has already clicked keeps focus.
   */
  const searchCallbackRef = useCallback<RefCallback<HTMLElement>>((el) => {
    if (el) {
      const focusAtMount = el.ownerDocument.activeElement;
      setTimeout(() => {
        if (el.ownerDocument.activeElement === focusAtMount) {
          el.querySelector("input")?.focus();
        }
      }, 100);
    }
  }, []);

  const {
    selectedItemsCount,
    availableItemsCount,
    selectedItemsFiltered,
    availableItemsFiltered,
    searchText,
    onChangeSearchInput,
    onAddItemToSelectedList,
    onRemoveItemFromSelectedList,
    onReorderSelectedItems,
  } = useItemPicker({
    allItems,
    selectedItems,
    onSelectedItemsChange,
    maxSelections,
  });

  const listRef = useRef<HTMLDivElement>(null);

  const handleDragEnd = useCallback(() => {
    setTimeout(() => {
      const listItems =
        listRef.current?.querySelectorAll<HTMLDivElement>(".saltOption");
      if (listItems) {
        const orderedItemNames = Array.from(listItems).map(getOptionName);
        onReorderSelectedItems(orderedItemNames);
      }
    }, 300);
  }, [onReorderSelectedItems]);

  const SearchContainer = searchForm ? "form" : "div";
  const searchPlaceholderText = `Find ${singularForm(itemTypeName)}`;
  const maxSelectionsSubHeading = maxSelections ? `(${maxSelections} max)` : "";
  const selectedItemsHeading = selectedItemsHeadingProp ?? `${selectedItemsCount} ${selectedItemsCount === 1 ? singularForm(itemTypeName) : pluralForm(itemTypeName)} in view ${maxSelectionsSubHeading}`;
  const availableItemsHeading = availableItemsHeadingProp ?? `${availableItemsCount} available ${availableItemsCount === 1 ? singularForm(itemTypeName) : pluralForm(itemTypeName)}`;

  const selectedList = (
    <>
      <div className={`${classBase}-sectionHeader`}>{selectedItemsHeading}</div>
      <DragDropProvider onDragEnd={handleDragEnd}>
        <ListBox
          className={`${classBase}-selectedList`}
          onSelectionChange={onSelectionChange}
          ref={listRef}
          selected={selected}
        >
          {selectedItemsFiltered.map((item, index) => (
            <SelectedListItem
              item={item}
              index={index}
              key={item.name}
              marked={markedItems?.includes(item.name)}
              onClickLabel={
                onClickItemLabel
                  ? (evt) => onClickItemLabel(item.name, evt)
                  : undefined
              }
              onRemove={onRemoveItemFromSelectedList}
              searchPattern={searchText.toLowerCase() as Lowercase<string>}
              value={item}
            />
          ))}
        </ListBox>
      </DragDropProvider>
    </>
  );

  const availableList = (
    <>
      <div
        className={cx(
          `${classBase}-sectionHeader`,
          `${classBase}-availableHeader`,
        )}
      >
        {availableItemsHeading}
      </div>
      <ListBox className={`${classBase}-availableList`} selected={NO_SELECTION}>
        {availableItemsFiltered.map((item, index) => (
          <AvailableListItem
            item={item}
            index={index}
            key={item.name}
            onAdd={onAddItemToSelectedList}
            marked={markedItems?.includes(item.name)}
            onClickLabel={
              onClickItemLabel
                ? (evt) => onClickItemLabel(item.name, evt)
                : undefined
            }
            searchPattern={searchText.toLowerCase() as Lowercase<string>}
            value={item}
            disabled={selectedItemsCount === maxSelections}
          />
        ))}
      </ListBox>
    </>
  );

  return (
    <div
      {...htmlAttributes}
      className={cx(classBase, className)}
      ref={forwardedRef}
    >
      {header}
      <SearchContainer className={`${classBase}-search`} role="search">
        <Input
          bordered
          startAdornment={searchIcon}
          placeholder={searchPlaceholderText}
          ref={searchCallbackRef}
          value={searchText}
          onChange={onChangeSearchInput}
        />
      </SearchContainer>

      <div className={`${classBase}-scrollContainer vuuScrollable`}>
        {layout === "v-selected-available" ? (
          <>
            {selectedList}
            {availableList}
          </>
        ) : (
          <>
            {availableList}
            {selectedList}
          </>
        )}
      </div>
      {footer}
    </div>
  );
});
