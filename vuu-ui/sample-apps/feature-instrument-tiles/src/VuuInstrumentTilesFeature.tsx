import { useData } from "@vuu-ui/core";
import type { DataSourceFilter, TableSchema } from "@vuu-ui/vuu-data-types";
import { buildColumnMap, metadataKeys } from "@vuu-ui/vuu-utils";
import { useEffect, useMemo, useState } from "react";
import { InstrumentTile } from "./InstrumentTile";
import { InstrumentTileContainer } from "./InstrumentTileContainer";
import { useDataSource } from "./useDataSource";

import "./VuuInstrumentTilesFeature.css";

const classBase = "VuuInstrumentTilesFeature";

const { KEY } = metadataKeys;

const instrumentKeys = ["AAOO.L", "AAPZ.AS", "ABB.MC", "ABK.N", "CDQ.L"];

const filterSpec: DataSourceFilter = {
  filter: `ric in [${instrumentKeys.map((i) => `"${i}"`).join(",")}]`,
  filterStruct: {
    op: "in",
    column: "ric",
    values: instrumentKeys,
  },
};

const InstrumentTiles = ({
  instrumentPricesSchema,
}: {
  instrumentPricesSchema: TableSchema;
}) => {
  const { VuuDataSource } = useData();

  const dataSource = useMemo(
    () =>
      new VuuDataSource({
        bufferSize: 200,
        table: instrumentPricesSchema.table,
        columns: instrumentPricesSchema.columns.map((col) => col.name),
        filterSpec,
        title: "Instrument Tiles",
      }),
    [
      VuuDataSource,
      instrumentPricesSchema.columns,
      instrumentPricesSchema.table,
    ],
  );

  const instruments = useDataSource({
    dataSource,
    instruments: instrumentKeys,
  });

  const columnMap = useMemo(
    () => buildColumnMap(dataSource.columns),
    [dataSource.columns],
  );

  return (
    <InstrumentTileContainer>
      {instruments.map((instrument) => (
        <InstrumentTile
          columnMap={columnMap}
          instrument={instrument}
          key={instrument[KEY]}
        />
      ))}
    </InstrumentTileContainer>
  );
};

const VuuInstrumentTilesFeature = () => {
  const { getServerAPI } = useData();
  const [instrumentPricesSchema, setInstrumentPricesSchema] =
    useState<TableSchema>();

  useEffect(() => {
    getServerAPI()
      .then((serverAPI) =>
        serverAPI.getTableSchema({
          module: "SIMUL",
          table: "instrumentPrices",
        }),
      )
      .then(setInstrumentPricesSchema);
  }, [getServerAPI]);

  return (
    <div className={classBase}>
      {instrumentPricesSchema ? (
        <InstrumentTiles instrumentPricesSchema={instrumentPricesSchema} />
      ) : null}
    </div>
  );
};

export default VuuInstrumentTilesFeature;
