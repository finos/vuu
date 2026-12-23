import type { DataSource } from "@vuu-ui/vuu-data-types";
import type { TableProps } from "@vuu-ui/vuu-table";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditableTableContainer } from "../../src/editable-table/EditableTableContainer";
import { useTableEditor } from "../../src/table-editor";

vi.mock("@vuu-ui/vuu-table", () => ({
  Table: ({ EmptyDisplay }: TableProps) =>
    EmptyDisplay ? <EmptyDisplay /> : null,
}));

vi.mock("../../src/datasource-stats/DatasourceStats", () => ({
  DataSourceStats: () => null,
}));

const WARNING =
  "[useTableEditor] used outside an EditableTableContainer, returns undefined";

const dataSource = { editCell: vi.fn() } as unknown as DataSource;

const NoItems = () => {
  const { downloadTemplate } = useTableEditor() ?? {};
  return <span>{downloadTemplate ? "has template" : "no template"}</span>;
};

describe("useTableEditor", () => {
  let container: HTMLDivElement;
  let root: Root;
  const warn = vi.spyOn(console, "warn");

  const render = (element: ReactElement) =>
    act(async () => {
      root.render(element);
    });

  beforeEach(() => {
    warn.mockReset();
    container = document.body.appendChild(document.createElement("div"));
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  // first, as the warning is only logged once
  it("gives the container's actions inside one, without a warning", async () => {
    await render(
      <EditableTableContainer
        EmptyDisplay={NoItems}
        config={{ columns: [{ name: "ric", serverDataType: "string" }] }}
        csvTemplate
        dataSource={dataSource}
        editModel="direct"
      />,
    );
    expect(container.textContent).toContain("has template");
    expect(warn).not.toHaveBeenCalledWith(WARNING);
  });

  it("is undefined outside a container, and warns once", async () => {
    await render(
      <>
        <NoItems />
        <NoItems />
      </>,
    );
    expect(container.textContent).toBe("no templateno template");
    expect(warn.mock.calls).toEqual([[WARNING]]);
  });
});
