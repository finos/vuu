import { isValidNumber, MEASURES } from "@vuu-ui/vuu-utils";
import { useLayoutEffectSkipFirst } from "@vuu-ui/vuu-utils/react";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  applyOverflowClassToWrappedItems,
  removeOverflowIndicatorIfNoLongerNeeded,
  correctForWrappedHighPriorityItems,
  getNonWrappedAndWrappedItems,
  NO_WRAPPED_ITEMS,
  highPriorityItemsHaveWrappedButShouldNotHave,
  switchWrappedItemIntoView,
  OverflowItem,
  overflowIndicatorHasWrappedButShouldNotHave,
  correctForWrappedOverflowIndicator,
} from "./overflow-utils";
import { MenuActionHandler, MenuBuilder } from "@vuu-ui/vuu-context-menu";

const orientation = "horizontal";

/**
 * Hides the group columns that don't fit in the group header cell and lists
 * them in the overflow menu. Picking one from the menu swaps it into view.
 */
export const useGroupHeaderOverflow = (itemCount: number) => {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const wrappedItemsRef = useRef<OverflowItem[]>(NO_WRAPPED_ITEMS);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const setOverflowTabIndex = useCallback((tabIndex: "0" | "-1") => {
    if (containerRef.current) {
      containerRef.current
        .querySelector(".vuuTableGroupHeaderCell-overflowIndicator button")
        ?.setAttribute("tabindex", tabIndex);
    }
  }, []);

  const handleResize = useCallback(async () => {
    if (container) {
      let [nonWrapped, wrapped] = getNonWrappedAndWrappedItems(
        container,
        orientation,
      );
      applyOverflowClassToWrappedItems(
        container,
        wrapped,
        "vuuTableGroupHeaderCell-inner",
      );
      if (overflowIndicatorHasWrappedButShouldNotHave(wrapped)) {
        wrapped = await correctForWrappedOverflowIndicator(
          container,
          wrapped,
          orientation,
        );
      }
      while (
        highPriorityItemsHaveWrappedButShouldNotHave(nonWrapped, wrapped)
      ) {
        [nonWrapped, wrapped] = await correctForWrappedHighPriorityItems(
          container,
          nonWrapped,
          wrapped,
          orientation,
        );
      }
      if (wrapped.length === 1) {
        if (removeOverflowIndicatorIfNoLongerNeeded(container, orientation)) {
          wrapped = NO_WRAPPED_ITEMS;
        }
      }

      if (wrappedItemsRef.current.length === 0 && wrapped.length > 0) {
        setOverflowTabIndex("0");
      } else if (wrappedItemsRef.current.length > 0 && wrapped.length === 0) {
        setOverflowTabIndex("-1");
      }

      wrappedItemsRef.current = wrapped;
    }
  }, [container, setOverflowTabIndex]);

  const hasOverflowItem = (
    opt: unknown,
  ): opt is {
    overflowItem: OverflowItem;
  } => typeof opt === "object" && opt !== null && "overflowItem" in opt;

  const [menuBuilder, menuActionHandler] = useMemo((): [
    MenuBuilder,
    MenuActionHandler,
  ] => {
    return [
      () => {
        const { current: menuItems } = wrappedItemsRef;
        return (
          menuItems
            // the wrapped items can include the overflow indicator itself
            .filter(({ index }) => index !== "overflow")
            .map((item) => ({
              label: item.label,
              id: `activate-item-${item.index}`,
              options: { overflowItem: item },
            }))
        );
      },
      // The menu items are the hidden columns. Picking one swaps it into view.
      (_menuItemId, options) => {
        if (container && hasOverflowItem(options)) {
          const [, wrappedItems] = switchWrappedItemIntoView(
            container,
            options.overflowItem,
            orientation,
          );
          wrappedItemsRef.current = wrappedItems;
        }
        return true;
      },
    ];
  }, [container]);

  const resizeObserver = useMemo(() => {
    const { sizeProp } = MEASURES[orientation];
    let currentSize = 0;
    return new ResizeObserver((entries: ResizeObserverEntry[]) => {
      for (const entry of entries) {
        const { [sizeProp]: actualSize } = entry.contentRect;
        // This is important. Sometimes tiny sub-pixel differeces
        // can be reported, which break the layout assumptions
        const size = Math.round(actualSize as number);
        if (isValidNumber(size) && currentSize !== size) {
          currentSize = size;
          handleResize();
        }
      }
    });
  }, [handleResize]);

  useLayoutEffectSkipFirst(() => {
    handleResize();
  }, [handleResize, itemCount]);

  useMemo(() => {
    if (container) {
      resizeObserver.observe(container);
    }
  }, [container, resizeObserver]);

  const callbackRef = useCallback((el: HTMLDivElement | null) => {
    setContainer((containerRef.current = el));
  }, []);

  return {
    menuActionHandler,
    menuBuilder,
    rootRef: callbackRef,
  };
};
