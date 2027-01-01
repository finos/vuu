import { ListBox, ListBoxProps, Option, OptionProps } from "@salt-ds/core";
import { DragDropProvider, useSortable } from "@vuu-ui/vuu-utils/react";
import { useCallback, useRef } from "react";

export const SortableOption = ({
  id,
  index,
  value,
  ...optionProps
}: OptionProps & { id: string; index: number }) => {
  const { ref } = useSortable({ id, index });
  return <Option {...optionProps} id={id} ref={ref} value={value} />;
};

export const SortableList = ({
  children,
  onReorderListItems,
  ...listBoxProps
}: ListBoxProps & {
  onReorderListItems?: (listItems: unknown[]) => void;
}) => {
  const listRef = useRef<HTMLDivElement>(null);
  const handleDragEnd = useCallback(() => {
    setTimeout(() => {
      const listItems = listRef.current?.querySelectorAll(".saltOption");
      if (listItems) {
        // While the drop animation is running, the dropped item is in the list
        // twice. A Set keeps one of them.
        const ids = new Set(Array.from(listItems, ({ id }) => id));
        onReorderListItems?.(Array.from(ids));
      }
    }, 300);
  }, [onReorderListItems]);

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      <ListBox {...listBoxProps} ref={listRef}>
        {children}
      </ListBox>
    </DragDropProvider>
  );
};
