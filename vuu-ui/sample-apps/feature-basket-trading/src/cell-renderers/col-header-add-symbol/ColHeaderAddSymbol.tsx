import { Button } from "@salt-ds/core";
import { useContextPanel } from "@vuu-ui/core";
import { type MouseEventHandler, useCallback } from "react";
import { InstrumentSearch } from "../../instrument-search";

import "./ColHeaderAddSymbol.css";

const classBase = "vuuColHeaderAddSymbol";

export const ColHeaderAddSymbol = () => {
  const showContextPanel = useContextPanel();

  const handleClick = useCallback<MouseEventHandler>(
    (e) => {
      e.stopPropagation();
      showContextPanel(<InstrumentSearch />, "Add Ticker");
    },
    [showContextPanel],
  );

  return (
    <span className={classBase}>
      <Button
        appearance="solid"
        aria-label="Add ticker"
        data-icon="add"
        onClick={handleClick}
        sentiment="neutral"
      />
    </span>
  );
};
