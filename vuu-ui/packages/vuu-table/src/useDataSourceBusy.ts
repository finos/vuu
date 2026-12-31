import type { DataSource } from "@vuu-ui/vuu-data-types";
import { useEffect, useState } from "react";

/** True while `dataSource` is busy. */
export const useDataSourceBusy = (dataSource: DataSource) => {
  const [busy, setBusy] = useState(dataSource.busy);

  useEffect(() => {
    setBusy(dataSource.busy);
    dataSource.on("busy", setBusy);
    return () => {
      dataSource.removeListener("busy", setBusy);
    };
  }, [dataSource]);

  return busy;
};
