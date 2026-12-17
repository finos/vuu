import { Button, FlexLayout, Switch } from "@salt-ds/core";
import { ArrayDataSource } from "@vuu-ui/vuu-data-local";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { Table } from "@vuu-ui/vuu-table";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { useMemo, useState } from "react";

const config: TableConfig = {
  columns: [
    { name: "id", serverDataType: "int", width: 60 },
    { name: "event", serverDataType: "string", width: 240 },
  ],
};

/** An ArrayDataSource that rows can be added to, as they arrive. */
class GrowingDataSource extends ArrayDataSource {
  #count: number;

  constructor(initialCount: number) {
    super({
      columnDescriptors: config.columns,
      data: Array.from({ length: initialCount }, (_, i) => [i, `Event ${i}`]),
      keyColumn: "id",
    });
    this.#count = initialCount;
  }

  add(count: number) {
    for (let i = 0; i < count; i++) {
      const id = this.#count++;
      this.insert([id, `Event ${id}`] as VuuRowDataItemType[]);
    }
  }
}

const FollowNewRowsTemplate = ({ initialCount }: { initialCount: number }) => {
  const dataSource = useMemo(
    () => new GrowingDataSource(initialCount),
    [initialCount],
  );
  const [follow, setFollow] = useState(true);
  return (
    <FlexLayout direction="column" gap={1} style={{ padding: 8 }}>
      <FlexLayout align="center" gap={1}>
        <Button onClick={() => dataSource.add(1)}>Add a row</Button>
        <Button onClick={() => dataSource.add(20)}>Add 20 rows</Button>
        <Switch
          checked={follow}
          label="Follow new rows"
          onChange={(evt) => setFollow(evt.target.checked)}
        />
      </FlexLayout>
      <Table
        config={config}
        dataSource={dataSource}
        followNewRows={follow}
        height={300}
        renderBufferSize={0}
        width={400}
      />
    </FlexLayout>
  );
};

/**
 * A table that opens at its last row and keeps the last row in view as rows
 * are added, while scrolled to its end.
 */
export const FollowNewRows = () => <FollowNewRowsTemplate initialCount={50} />;

/** As FollowNewRows, starting with no rows. */
export const FollowNewRowsEmpty = () => (
  <FollowNewRowsTemplate initialCount={0} />
);
