import React, { ReactElement } from "react";

export const getGridItemChild = (
  gridItems: ReactElement[],
  gridItemId: string,
): ReactElement => {
  const targetGridItem = gridItems.find(
    // biome-ignore lint/suspicious/noExplicitAny: props vary by layout component type
    (gridItem) => (gridItem.props as any)?.id === gridItemId,
  );
  if (targetGridItem) {
    return targetGridItem;
  } else {
    throw Error(`getGridItemChild #${gridItemId} not found`);
  }
};

export const addChildToStackedGridItem = (
  stackElement: ReactElement,
  childElement: ReactElement,
) => {
  // biome-ignore lint/suspicious/noExplicitAny: props vary by layout component type
  const stackProps: any = stackElement.props;
  if (Array.isArray(stackProps.children)) {
    console.log(`children is an array`);
  }

  const stackChildren = stackProps.children;
  // can we add an imperative API method to Stack ?
  return React.cloneElement(
    stackElement,
    // biome-ignore lint/suspicious/noExplicitAny: props passed to cloneElement vary by layout component type
    { active: stackChildren.length } as any,
    stackChildren.concat(childElement),
  );
};
