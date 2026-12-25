import { Button } from "@salt-ds/core";
import { useContextPanel, useHideContextPanel } from "@vuu-ui/core";
import { LIMIT_MINIMUMS_TABLE } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useData } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo } from "react";
import { useContextPanelTitle } from "./LimitsPageLayout";

const MINIMUMS_TITLE = "Minimum hard limits";

const minimumsConfig: TableConfig = {
  columns: [
    {
      name: "entity_id",
      label: "Entity",
      serverDataType: "string",
      width: 100,
    },
    { name: "metric", label: "Metric", serverDataType: "string", width: 150 },
    { name: "minimum", label: "Minimum", serverDataType: "double", width: 90 },
  ],
  rowSeparators: true,
  zebraStripes: true,
};

const minimumsColumns = minimumsConfig.columns.map(({ name }) => name);

/**
 * Opens or closes the minimum hard limits, read only, in the context panel.
 * A minimum set on an entity applies to the entities below it that don't set
 * their own. It renders nothing on remote data, as the Vuu server's LIMITS
 * module has no limitMinimums table.
 */
export const LimitMinimumsButton = () => {
  const { isLocalData, VuuDataSource } = useData();
  const showContextPanel = useContextPanel();
  const hideContextPanel = useHideContextPanel();
  const minimumsOpen = useContextPanelTitle() === MINIMUMS_TITLE;

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        columns: minimumsColumns,
        table: LIMIT_MINIMUMS_TABLE,
      }),
    [VuuDataSource],
  );

  const toggleMinimums = useCallback(() => {
    if (minimumsOpen) {
      hideContextPanel?.();
    } else {
      showContextPanel(
        <div className="TraderLimits-minimums">
          <Table config={minimumsConfig} dataSource={dataSource} />
        </div>,
        MINIMUMS_TITLE,
      );
    }
  }, [dataSource, hideContextPanel, minimumsOpen, showContextPanel]);

  return isLocalData ? (
    <Button data-testid="limit-minimums" onClick={toggleMinimums}>
      Minimums
    </Button>
  ) : null;
};
