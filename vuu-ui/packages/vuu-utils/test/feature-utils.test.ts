import { describe, expect, it } from "vitest";
import {
  type DynamicFeatureDescriptor,
  getCustomAndTableFeatures,
  isSameTable,
} from "../src/feature-utils";

const instruments = { module: "SIMUL", table: "instruments" };
const tableSchema = { columns: [], key: "id", table: instruments };

const feature = (
  props: Partial<DynamicFeatureDescriptor>,
): DynamicFeatureDescriptor => ({
  leftNavLocation: "vuu-features",
  name: "filter-table",
  title: "Filter table",
  url: "/filter-table.js",
  ...props,
});

describe("isSameTable", () => {
  it("compares module and table", () => {
    expect(isSameTable(instruments, { ...instruments })).toBe(true);
    expect(isSameTable(instruments, { ...instruments, table: "prices" })).toBe(
      false,
    );
    expect(isSameTable(instruments, { ...instruments, module: "BASKET" })).toBe(
      false,
    );
  });
});

describe("getCustomAndTableFeatures", () => {
  it("expands a wildcard table feature for each table schema", () => {
    const { tableFeatures } = getCustomAndTableFeatures(
      [
        feature({
          featureProps: { vuuTables: "*" },
          leftNavLocation: "vuu-tables",
        }),
      ],
      [tableSchema],
    );
    expect(tableFeatures).toHaveLength(1);
    expect(tableFeatures[0]).toMatchObject({ ComponentProps: { tableSchema } });
  });

  it("omits ViewProps from a table-backed custom feature without viewProps", () => {
    const { dynamicFeatures } = getCustomAndTableFeatures(
      [feature({ featureProps: { vuuTables: [instruments] } })],
      [tableSchema],
    );
    expect(dynamicFeatures).toHaveLength(1);
    expect(dynamicFeatures[0]).not.toHaveProperty("ViewProps");
  });
});
