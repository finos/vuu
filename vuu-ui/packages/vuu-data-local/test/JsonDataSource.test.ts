import type { DataSourceCallbackMessage } from "@vuu-ui/vuu-data-types";
import { Range } from "@vuu-ui/vuu-utils";
import { describe, expect, it } from "vitest";
import { JsonDataSource } from "../src/json-data-source/JsonDataSource";

describe("JsonDataSource", () => {
  it("describes every subscribed column in the schema", async () => {
    const dataSource = new JsonDataSource({ data: { a: { b: { c: 1 } } } });
    const messages: DataSourceCallbackMessage[] = [];
    await dataSource.subscribe({ range: Range(0, 10) }, (message) =>
      messages.push(message),
    );

    const subscribed = messages.find(({ type }) => type === "subscribed");
    if (subscribed?.type !== "subscribed") {
      throw Error("not subscribed");
    }
    expect(subscribed.columns.length).toBeGreaterThan(2);
    expect(subscribed.tableSchema.columns.map(({ name }) => name)).toEqual(
      subscribed.columns,
    );
  });
});
