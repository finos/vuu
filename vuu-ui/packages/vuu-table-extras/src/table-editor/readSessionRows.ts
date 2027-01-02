import type {
  DataSource,
  DataSourceCallbackMessage,
  DataSourceRow,
  DataSourceSubscribedMessage,
} from "@vuu-ui/vuu-data-types";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import { buildColumnMap, metadataKeys, Range } from "@vuu-ui/vuu-utils";

const ACTION_COLUMN = "vuuAction";
const DEFAULT_TIMEOUT = 30_000;

/**
 * Reads every row of `dataSource`, in index order, as the values of
 * `columns`, then unsubscribes. Rows marked for deletion are left out.
 * `dataSource` must not be subscribed yet.
 */
export const readSessionRows = (
  dataSource: DataSource,
  columns: readonly string[],
  timeout = DEFAULT_TIMEOUT,
): Promise<VuuRowDataItemType[][]> =>
  new Promise((resolve, reject) => {
    const collected = new Map<number, DataSourceRow>();
    let columnMap = buildColumnMap(dataSource.columns);
    let size: number | undefined;
    let settled = false;

    const settle = (done: () => void) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        dataSource.unsubscribe();
        done();
      }
    };

    const timer = setTimeout(
      () =>
        settle(() => reject(Error(`rows not received within ${timeout}ms`))),
      timeout,
    );

    const resolveIfComplete = () => {
      if (size !== undefined && collected.size >= size) {
        const actionIndex = columnMap[ACTION_COLUMN];
        const rows: VuuRowDataItemType[][] = [];
        for (let i = 0; i < size; i++) {
          const row = collected.get(i);
          if (
            row &&
            (actionIndex === undefined || row[actionIndex] !== "deleteRow")
          ) {
            rows.push(columns.map((column) => row[columnMap[column]]));
          }
        }
        settle(() => resolve(rows));
      }
    };

    const handleMessage = (message: DataSourceCallbackMessage) => {
      if (message.type === "subscribed") {
        columnMap = buildColumnMap(
          (message as DataSourceSubscribedMessage).columns,
        );
      } else if (message.type === "viewport-update") {
        if (message.size !== undefined && message.size !== size) {
          size = message.size;
          const to = size;
          // deferred, a local data source answers within the range setter
          setTimeout(() => {
            if (!settled) {
              dataSource.range = Range(0, to);
            }
          }, 0);
        }
        for (const row of message.rows ?? []) {
          collected.set(row[metadataKeys.IDX] as number, row);
        }
        resolveIfComplete();
      }
    };

    dataSource.subscribe({ range: Range(0, 0) }, handleMessage);
  });
