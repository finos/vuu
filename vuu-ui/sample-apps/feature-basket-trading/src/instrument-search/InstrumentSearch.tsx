import { useData } from "@vuu-ui/core";
import type { TableProps } from "@vuu-ui/vuu-table";
import { TableSearch } from "@vuu-ui/vuu-table-extras";
import { useEffect, useMemo } from "react";

const searchColumns = ["description"];

/** Basket constituents, to search and drag onto the basket being edited. */
export const InstrumentSearch = () => {
  const { VuuDataSource } = useData();

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        bufferSize: 100,
        columns: ["description", "ric"],
        sort: { sortDefs: [{ column: "description", sortType: "A" }] },
        table: { module: "BASKET", table: "basketConstituent" },
        title: "Basket Trading",
      }),
    [VuuDataSource],
  );

  useEffect(() => () => dataSource.unsubscribe(), [dataSource]);

  const tableProps = useMemo<TableProps>(
    () => ({
      allowDragDrop: "drag-copy",
      config: { columns: [{ name: "description" }] },
      dataSource,
      id: "basket-instruments",
    }),
    [dataSource],
  );

  return <TableSearch TableProps={tableProps} searchColumns={searchColumns} />;
};
