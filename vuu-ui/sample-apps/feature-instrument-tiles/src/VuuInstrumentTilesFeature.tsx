import { useData } from "@vuu-ui/core";
import { DataSourceFilter, TableSchema } from "@vuu-ui/vuu-data-types";
import { buildColumnMap, metadataKeys } from "@vuu-ui/vuu-utils";
import { useMemo } from "react";
import { InstrumentTile } from "./InstrumentTile";
import { InstrumentTileContainer } from "./InstrumentTileContainer";
import { useDataSource } from "./useDataSource";

import "./VuuInstrumentTilesFeature.css";

const classBase = "VuuInstrumentTilesFeature";

export interface InstrumentTilesFeatureProps {
  instrumentPricesSchema: TableSchema;
}

const { KEY } = metadataKeys;

const instrumentKeys = ["AAA.L", "AAV.L", "ABB.MC", "ABK.N", "CDQ.L"];

const filterSpec: DataSourceFilter = {
  filter: `ric in [${instrumentKeys.map((i) => `"${i}"`).join(",")}]`,
  filterStruct: {
    op: "in",
    column: "ric",
    values: instrumentKeys,
  },
};

const VuuInstrumentTilesFeature = ({
  instrumentPricesSchema,
}: InstrumentTilesFeatureProps) => {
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
    <div className={classBase}>
      <InstrumentTileContainer>
        {instruments.map((instrument) => (
          <InstrumentTile
            columnMap={columnMap}
            instrument={instrument}
            key={instrument[KEY]}
          />
        ))}
      </InstrumentTileContainer>
    </div>
  );
};

export default VuuInstrumentTilesFeature;
