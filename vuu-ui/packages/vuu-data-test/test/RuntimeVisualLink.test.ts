import type {
  DataSourceBase,
  DataSourceRowWithBigint,
} from "@vuu-ui/vuu-data-types";
import { EventEmitter, metadataKeys } from "@vuu-ui/vuu-utils";
import { describe, expect, it } from "vitest";
import { RuntimeVisualLink } from "../src/RuntimeVisualLink";

type DataSource = DataSourceBase<DataSourceRowWithBigint>;

const createParent = (selectedKeys: string[]) =>
  Object.assign(new EventEmitter(), {
    columns: ["id"],
    // column values follow the row metadata
    getRowByKey: (key: string) => [...Array(metadataKeys.count), key],
    getSelectedRowIds: () => selectedKeys,
  }) as unknown as DataSource;

const createChild = () => ({ baseFilter: undefined }) as unknown as DataSource;

describe("RuntimeVisualLink", () => {
  it("filters the child when parent rows are already selected", () => {
    const child = createChild();
    new RuntimeVisualLink(child, createParent(["A"]), "parentId", "id");
    expect(child.baseFilter).toEqual({ filter: 'parentId = "A"' });
  });

  it("leaves the child unfiltered when no parent row is selected", () => {
    const child = createChild();
    new RuntimeVisualLink(child, createParent([]), "parentId", "id");
    expect(child.baseFilter).toBeUndefined();
  });
});
