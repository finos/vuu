import {
  buildDataColumnMapFromSchema,
  type RpcService,
  type ServiceHandler,
  tableContainer,
  VuuModule,
} from "@vuu-ui/vuu-data-test";
import type { TableSchema } from "@vuu-ui/vuu-data-types";

type DeskTableName = "positions";

export const deskSchemas: Record<DeskTableName, TableSchema> = {
  positions: {
    columns: [
      { name: "ric", serverDataType: "string" },
      { name: "quantity", serverDataType: "int" },
      { name: "status", serverDataType: "string" },
    ],
    key: "ric",
    table: { module: "DESK", table: "positions" },
  },
};

class DeskModule extends VuuModule<DeskTableName> {
  protected schemas = deskSchemas;
  protected tables = {
    positions: tableContainer.createTable(
      deskSchemas.positions,
      [
        ["BARC.L", 2500, "Open"],
        ["SHEL.L", 400, "Locked"],
        ["VOD.L", 1000, "Open"],
      ],
      buildDataColumnMapFromSchema(deskSchemas.positions),
    ),
  };
  protected menus = undefined;
  protected menuServices = undefined;
  protected visualLinks = undefined;

  #closePosition: ServiceHandler = async ({ params }) => {
    const { positions } = this.tables;
    const { ric } = params as { ric: string };
    const row = positions.findByKey(ric);
    if (row[positions.map.status] === "Locked") {
      return { type: "ERROR_RESULT", errorMessage: `${ric} is locked` };
    }
    positions.update(ric, "quantity", 0);
    positions.update(ric, "status", "Closed");
    return { type: "SUCCESS_RESULT", data: undefined };
  };

  protected services: Record<DeskTableName, RpcService[]> = {
    positions: [{ rpcName: "closePosition", service: this.#closePosition }],
  };
}

export const deskModule = new DeskModule("DESK");
