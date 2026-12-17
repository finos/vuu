import {
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useSize } from "./useSize";

const ROW_HEIGHT = 24;

export interface VirtualRowsProps<T extends { key: number }> {
  "aria-label": string;
  className?: string;
  /** In the order they arrived. */
  items: readonly T[];
  /** Newest at the top, else oldest at the top. */
  newestFirst: boolean;
  onSelect: (item: T) => void;
  renderRow: (item: T) => ReactNode;
  selectedKey?: number;
}

/**
 * A list of items in the order they arrived, or the reverse, that renders only
 * the rows in view. Scrolled to the newest end it follows new items, elsewhere
 * the rows in view stay where they are as items arrive.
 */
export const VirtualRows = <T extends { key: number }>({
  "aria-label": ariaLabel,
  className,
  items,
  newestFirst,
  onSelect,
  renderRow,
  selectedKey,
}: VirtualRowsProps<T>) => {
  const { height, ref: sizeRef } = useSize();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const newestRef = useRef<number>(undefined);
  /** Scrolled to the newest end, before the latest items arrived. */
  const atNewestRef = useRef(true);

  /** Where the item at an index into items is shown, from the top. */
  const position = (index: number) =>
    newestFirst ? items.length - 1 - index : index;

  const newest = items.at(-1)?.key;
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const previous = newestRef.current;
    newestRef.current = newest;
    if (!scroller || previous === undefined) return;
    if (newestFirst) {
      if (scroller.scrollTop > 0) {
        const index = items.findLastIndex(({ key }) => key <= previous);
        const added = index === -1 ? 0 : items.length - 1 - index;
        scroller.scrollTop += added * ROW_HEIGHT;
      }
    } else if (atNewestRef.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [items, newest, newestFirst]);

  // Changing the order shows the newest items
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller) {
      scroller.scrollTop = newestFirst ? 0 : scroller.scrollHeight;
      atNewestRef.current = true;
    }
  }, [newestFirst]);

  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
  const last = Math.min(
    items.length,
    Math.ceil((scrollTop + height) / ROW_HEIGHT) + 5,
  );

  // The selected item is scrolled into view, however it was selected
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the selection changes
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const index = items.findIndex(({ key }) => key === selectedKey);
    if (scroller && index !== -1) {
      const top = position(index) * ROW_HEIGHT;
      const { clientHeight } = scroller;
      if (top < scroller.scrollTop) scroller.scrollTop = top;
      else if (top + ROW_HEIGHT > scroller.scrollTop + clientHeight)
        scroller.scrollTop = top + ROW_HEIGHT - clientHeight;
    }
  }, [selectedKey]);

  const handleKeyDown = (evt: KeyboardEvent) => {
    const down = newestFirst ? -1 : 1;
    const step = { ArrowDown: down, ArrowUp: -down }[evt.key];
    if (step && items.length > 0) {
      evt.preventDefault();
      const current = items.findIndex(({ key }) => key === selectedKey);
      const next =
        current === -1
          ? newestFirst
            ? items.length - 1
            : 0
          : Math.min(items.length - 1, Math.max(0, current + step));
      onSelect(items[next]);
    }
  };

  const rows: ReactNode[] = [];
  for (let i = first; i < last; i++) {
    const item = items[position(i)];
    const selected = item.key === selectedKey;
    rows.push(
      // biome-ignore lint/a11y/useKeyWithClickEvents: the list handles keys
      <div
        aria-selected={selected}
        className={`vuuMessageLogRow${selected ? " vuuMessageLogRow-selected" : ""}`}
        id={`vuu-message-log-row-${item.key}`}
        key={item.key}
        onClick={() => onSelect(item)}
        role="option"
        style={{ top: i * ROW_HEIGHT }}
      >
        {renderRow(item)}
      </div>,
    );
  }

  return (
    <div className={`vuuMessageLogRows ${className ?? ""}`} ref={sizeRef}>
      <div
        aria-activedescendant={
          selectedKey === undefined
            ? undefined
            : `vuu-message-log-row-${selectedKey}`
        }
        aria-label={ariaLabel}
        className="vuuMessageLogRows-scroller"
        onKeyDown={handleKeyDown}
        onScroll={(evt) => {
          const { clientHeight, scrollHeight, scrollTop } = evt.currentTarget;
          atNewestRef.current = newestFirst
            ? scrollTop === 0
            : scrollTop + clientHeight >= scrollHeight - ROW_HEIGHT / 2;
          setScrollTop(scrollTop);
        }}
        ref={scrollerRef}
        role="listbox"
        tabIndex={0}
      >
        <div style={{ height: items.length * ROW_HEIGHT }}>{rows}</div>
      </div>
    </div>
  );
};
