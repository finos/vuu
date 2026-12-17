import type { ColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { describe, expect, it, vi } from "vitest";
import {
  ColumnChangeSource,
  ColumnModel,
  SelectedColumnChangeType,
} from "@vuu-ui/vuu-table";
import {
  ColumnSetModel,
  type ColumnSetsState,
  getActiveColumnSetColumns,
  getColumnSetCopyName,
  getColumnSetNameError,
} from "../../src/column-sets/ColumnSetModel";

const allColumns: ColumnDescriptor[] = [
  "ric",
  "description",
  "bid",
  "ask",
  "last",
  "marketCap",
  "pe",
  "pb",
  "dividendYield",
].map((name) => ({ name }));

const byName = (...names: string[]) =>
  names.map((name) => allColumns.find((col) => col.name === name)!);

const names = (columns: readonly ColumnDescriptor[]) =>
  columns.map(({ name }) => name);

const twoSets: ColumnSetsState = {
  activeColumnSet: "Watchlist",
  columnSets: [
    {
      name: "Watchlist",
      columns: ["ric", "description", "bid", "ask", "last"],
      savedColumns: ["ric", "description", "bid", "ask", "last"],
    },
    {
      name: "Screening",
      columns: ["ric", "marketCap", "pe", "pb", "dividendYield"],
      savedColumns: ["ric", "marketCap", "pe", "pb", "dividendYield"],
    },
  ],
};

const createModels = (
  state?: ColumnSetsState,
  selected = byName("ric", "description", "bid", "ask", "last"),
) => {
  const columnModel = new ColumnModel(allColumns, selected);
  const columnSetModel = new ColumnSetModel(columnModel, state);
  const onChange = vi.fn();
  columnSetModel.on("change", onChange);
  return { columnModel, columnSetModel, onChange };
};

describe("ColumnSetModel", () => {
  it("starts with no column sets", () => {
    const { columnSetModel } = createModels();
    expect(columnSetModel.columnSets).toEqual([]);
    expect(columnSetModel.activeColumnSet).toBeUndefined();
    expect(columnSetModel.isModified).toBe(false);
  });

  it("ignores an active column set that does not exist", () => {
    const { columnSetModel } = createModels({
      ...twoSets,
      activeColumnSet: "Nope",
    });
    expect(columnSetModel.state.activeColumnSet).toBeUndefined();
  });

  describe("saveAs", () => {
    it("saves the columns in view, in order, as the active set", () => {
      const { columnSetModel, onChange } = createModels(
        undefined,
        byName("last", "ric", "bid"),
      );
      columnSetModel.saveAs(" Watchlist ");
      const expected: ColumnSetsState = {
        activeColumnSet: "Watchlist",
        columnSets: [
          {
            name: "Watchlist",
            columns: ["last", "ric", "bid"],
            savedColumns: ["last", "ric", "bid"],
          },
        ],
      };
      expect(columnSetModel.state).toEqual(expected);
      expect(onChange).toHaveBeenCalledWith(expected, "created");
    });

    it("refuses a name already in use, ignoring case", () => {
      const { columnSetModel } = createModels(twoSets);
      expect(() => columnSetModel.saveAs("screening")).toThrow(
        "already exists",
      );
      expect(() => columnSetModel.saveAs("  ")).toThrow("Enter a name");
    });
  });

  describe("setActiveColumnSet", () => {
    it("replaces the selected columns with those of the set", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      const onColumnsChange = vi.fn();
      columnModel.on("change", onColumnsChange);

      columnSetModel.setActiveColumnSet("Screening");

      expect(names(columnModel.selectedColumns)).toEqual([
        "ric",
        "marketCap",
        "pe",
        "pb",
        "dividendYield",
      ]);
      expect(onColumnsChange).toHaveBeenCalledWith(
        columnModel.selectedColumns,
        ColumnChangeSource.ColumnSet,
        { type: SelectedColumnChangeType.ColumnsReplaced },
      );
      expect(columnSetModel.state.activeColumnSet).toBe("Screening");
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "activated");
      // showing a set does not edit it
      expect(columnSetModel.columnSets[1].columns).toEqual(
        twoSets.columnSets[1].columns,
      );
    });

    it("ignores column names not available", () => {
      const { columnModel, columnSetModel } = createModels({
        activeColumnSet: "A",
        columnSets: [
          { name: "A", columns: ["ric"], savedColumns: ["ric"] },
          { name: "B", columns: ["ric", "gone"], savedColumns: ["ric"] },
        ],
      });
      columnSetModel.setActiveColumnSet("B");
      expect(names(columnModel.selectedColumns)).toEqual(["ric"]);
    });

    it("throws for an unknown set", () => {
      const { columnSetModel } = createModels(twoSets);
      expect(() => columnSetModel.setActiveColumnSet("Nope")).toThrow();
    });
  });

  describe("editing columns saves to the active set", () => {
    it("saves added, removed and reordered columns", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      const source = ColumnChangeSource.ColumnPicker;

      columnModel.addItemToSelectedColumns("marketCap", source);
      expect(columnSetModel.activeColumnSet?.columns).toEqual([
        "ric",
        "description",
        "bid",
        "ask",
        "last",
        "marketCap",
      ]);
      expect(onChange).toHaveBeenLastCalledWith(columnSetModel.state, "edited");

      columnModel.removeItemFromSelectedColumns("bid", source);
      columnModel.reorderSelectedColumns(
        ["marketCap", "ric", "description", "ask", "last"],
        ColumnChangeSource.Table,
      );
      expect(columnSetModel.activeColumnSet?.columns).toEqual([
        "marketCap",
        "ric",
        "description",
        "ask",
        "last",
      ]);
      // the saved columns are unchanged
      expect(columnSetModel.activeColumnSet?.savedColumns).toEqual(
        twoSets.columnSets[0].savedColumns,
      );
      expect(columnSetModel.isModified).toBe(true);
    });

    it("does not save edits when no set is active", () => {
      const { columnModel, onChange } = createModels();
      columnModel.addItemToSelectedColumns(
        "pe",
        ColumnChangeSource.ColumnPicker,
      );
      expect(onChange).not.toHaveBeenCalled();
    });

    it("stops saving edits once disposed", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.dispose();
      columnModel.addItemToSelectedColumns(
        "pe",
        ColumnChangeSource.ColumnPicker,
      );
      expect(onChange).not.toHaveBeenCalled();
      columnSetModel.connect();
      columnModel.addItemToSelectedColumns(
        "pb",
        ColumnChangeSource.ColumnPicker,
      );
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("revertToSaved", () => {
    it("restores the columns last saved", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      columnModel.removeItemFromSelectedColumns(
        "description",
        ColumnChangeSource.ColumnPicker,
      );
      columnSetModel.revertToSaved();
      expect(names(columnModel.selectedColumns)).toEqual(
        twoSets.columnSets[0].savedColumns,
      );
      expect(columnSetModel.activeColumnSet?.columns).toEqual(
        twoSets.columnSets[0].savedColumns,
      );
      expect(columnSetModel.isModified).toBe(false);
      expect(onChange).toHaveBeenLastCalledWith(
        columnSetModel.state,
        "reverted",
      );
    });

    it("does nothing when not modified", () => {
      const { columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.revertToSaved();
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("quick filter fields", () => {
    it("are those of the active set, and edits are saved to it", () => {
      const { columnSetModel, onChange } = createModels({
        ...twoSets,
        columnSets: twoSets.columnSets.map((set) =>
          set.name === "Screening"
            ? { ...set, quickFilterColumns: ["sector"] }
            : set,
        ),
      });
      expect(columnSetModel.quickFilterColumns).toBeUndefined();
      columnSetModel.setQuickFilterColumns(["exchange", "currency"]);
      expect(columnSetModel.activeColumnSet?.quickFilterColumns).toEqual([
        "exchange",
        "currency",
      ]);
      expect(onChange).toHaveBeenLastCalledWith(columnSetModel.state, "edited");
      columnSetModel.setActiveColumnSet("Screening");
      expect(columnSetModel.quickFilterColumns).toEqual(["sector"]);
    });

    it("with no set active, are saved by saveAs and kept by delete", () => {
      const { columnSetModel } = createModels({ columnSets: [] });
      columnSetModel.setQuickFilterColumns(["exchange"]);
      expect(columnSetModel.quickFilterColumns).toEqual(["exchange"]);
      columnSetModel.saveAs("Trading");
      expect(columnSetModel.activeColumnSet?.quickFilterColumns).toEqual([
        "exchange",
      ]);
      columnSetModel.setQuickFilterColumns(["sector"]);
      columnSetModel.delete("Trading");
      expect(columnSetModel.quickFilterColumns).toEqual(["sector"]);
    });

    it("are copied by duplicate", () => {
      const { columnSetModel } = createModels(twoSets);
      columnSetModel.setQuickFilterColumns(["exchange"]);
      columnSetModel.duplicate("Watchlist");
      expect(columnSetModel.activeColumnSet?.quickFilterColumns).toEqual([
        "exchange",
      ]);
    });
  });

  describe("quick filter fields, saved and reverted", () => {
    it("an edit marks the set modified; save keeps it, revert restores it", () => {
      const { columnSetModel, onChange } = createModels({
        ...twoSets,
        columnSets: twoSets.columnSets.map((set) => ({
          ...set,
          quickFilterColumns: ["ric"],
        })),
      });
      columnSetModel.setQuickFilterColumns(["ric", "bid"]);
      expect(columnSetModel.isModified).toBe(true);
      expect(columnSetModel.activeColumnSet?.savedQuickFilterColumns).toEqual([
        "ric",
      ]);
      columnSetModel.revertToSaved();
      expect(columnSetModel.quickFilterColumns).toEqual(["ric"]);
      expect(columnSetModel.isModified).toBe(false);
      expect(onChange).toHaveBeenLastCalledWith(
        columnSetModel.state,
        "reverted",
      );

      columnSetModel.setQuickFilterColumns(["bid"]);
      columnSetModel.save();
      expect(columnSetModel.activeColumnSet).toEqual({
        ...twoSets.columnSets[0],
        quickFilterColumns: ["bid"],
      });
      expect(columnSetModel.isModified).toBe(false);
    });

    it("an edit back to those saved leaves the set unmodified", () => {
      const { columnSetModel } = createModels({
        ...twoSets,
        columnSets: twoSets.columnSets.map((set) => ({
          ...set,
          quickFilterColumns: ["ric"],
        })),
      });
      columnSetModel.setQuickFilterColumns(["ric", "bid"]);
      columnSetModel.setQuickFilterColumns(["ric"]);
      expect(columnSetModel.isModified).toBe(false);
    });

    it("with no set active, an edit notifies listeners", () => {
      const { columnSetModel, onChange } = createModels();
      const { state } = columnSetModel;
      columnSetModel.setQuickFilterColumns(["bid"]);
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "edited");
      expect(columnSetModel.state).not.toBe(state);
      columnSetModel.setQuickFilterColumns(["bid"]);
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  describe("startNewColumnSet", () => {
    it("shows every column and no quick filters, with no set active", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.setQuickFilterColumns(["ric"]);
      columnSetModel.startNewColumnSet();
      expect(columnSetModel.isNewColumnSet).toBe(true);
      expect(columnSetModel.state.activeColumnSet).toBeUndefined();
      expect(names(columnModel.selectedColumns)).toEqual(names(allColumns));
      expect(columnSetModel.quickFilterColumns).toEqual([]);
      expect(onChange).toHaveBeenLastCalledWith(columnSetModel.state, "new");
    });

    it("saveAs saves the new set, with the columns in view", () => {
      const { columnModel, columnSetModel } = createModels(twoSets);
      columnSetModel.startNewColumnSet();
      columnModel.removeItemFromSelectedColumns(
        "ric",
        ColumnChangeSource.ColumnPicker,
      );
      columnSetModel.setQuickFilterColumns(["bid"]);
      columnSetModel.saveAs("Valuation");
      expect(columnSetModel.isNewColumnSet).toBe(false);
      expect(columnSetModel.activeColumnSet).toEqual({
        name: "Valuation",
        columns: names(allColumns).slice(1),
        savedColumns: names(allColumns).slice(1),
        quickFilterColumns: ["bid"],
      });
      // The set it began from is unchanged.
      expect(columnSetModel.columnSets[0]).toEqual(twoSets.columnSets[0]);
    });

    it("cancelNewColumnSet restores the set in view before", () => {
      const { columnModel, columnSetModel } = createModels(twoSets);
      columnSetModel.setQuickFilterColumns(["ric"]);
      columnSetModel.startNewColumnSet();
      columnSetModel.cancelNewColumnSet();
      expect(columnSetModel.isNewColumnSet).toBe(false);
      expect(columnSetModel.state.activeColumnSet).toBe("Watchlist");
      expect(names(columnModel.selectedColumns)).toEqual(
        twoSets.columnSets[0].columns,
      );
      expect(columnSetModel.quickFilterColumns).toEqual(["ric"]);
    });

    it("cancelNewColumnSet restores the columns in view with no set before", () => {
      const { columnModel, columnSetModel } = createModels(
        undefined,
        byName("bid", "ask"),
      );
      columnSetModel.setQuickFilterColumns(["ric"]);
      columnSetModel.startNewColumnSet();
      columnSetModel.cancelNewColumnSet();
      expect(names(columnModel.selectedColumns)).toEqual(["bid", "ask"]);
      expect(columnSetModel.quickFilterColumns).toEqual(["ric"]);
    });

    it("showing a set abandons the new set", () => {
      const { columnSetModel } = createModels(twoSets);
      columnSetModel.startNewColumnSet();
      columnSetModel.setActiveColumnSet("Screening");
      expect(columnSetModel.isNewColumnSet).toBe(false);
    });
  });

  describe("save", () => {
    it("saves the columns of the active set, so revert restores them", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      columnModel.removeItemFromSelectedColumns(
        "description",
        ColumnChangeSource.ColumnPicker,
      );
      const edited = names(columnModel.selectedColumns);
      expect(columnSetModel.isModified).toBe(true);
      columnSetModel.save();
      expect(columnSetModel.activeColumnSet?.savedColumns).toEqual(edited);
      expect(columnSetModel.isModified).toBe(false);
      expect(onChange).toHaveBeenLastCalledWith(columnSetModel.state, "saved");

      columnModel.removeItemFromSelectedColumns(
        "last",
        ColumnChangeSource.ColumnPicker,
      );
      columnSetModel.revertToSaved();
      expect(names(columnModel.selectedColumns)).toEqual(edited);
    });

    it("does nothing when not modified", () => {
      const { columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.save();
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("rename", () => {
    it("renames the active set", () => {
      const { columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.rename("Watchlist", "Prices");
      expect(columnSetModel.state.activeColumnSet).toBe("Prices");
      expect(columnSetModel.columnSets.map(({ name }) => name)).toEqual([
        "Prices",
        "Screening",
      ]);
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "renamed");
    });

    it("allows a change of case to the same name, refuses another set's name", () => {
      const { columnSetModel } = createModels(twoSets);
      columnSetModel.rename("Watchlist", "watchlist");
      expect(columnSetModel.state.activeColumnSet).toBe("watchlist");
      expect(() => columnSetModel.rename("watchlist", "Screening")).toThrow(
        "already exists",
      );
    });
  });

  describe("delete", () => {
    it("deletes the active set, leaving the columns in view", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      const selected = columnModel.selectedColumns;
      columnSetModel.delete("Watchlist");
      expect(columnSetModel.state).toEqual({
        columnSets: [twoSets.columnSets[1]],
      });
      expect(columnModel.selectedColumns).toBe(selected);
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "deleted");
    });

    it("deletes another set, the active set is unchanged", () => {
      const { columnSetModel } = createModels(twoSets);
      columnSetModel.delete("Screening");
      expect(columnSetModel.state.activeColumnSet).toBe("Watchlist");
      expect(columnSetModel.columnSets).toHaveLength(1);
    });
  });
});

describe("getActiveColumnSetColumns", () => {
  it("returns descriptors for the active set, in order", () => {
    expect(
      names(
        getActiveColumnSetColumns(
          { ...twoSets, activeColumnSet: "Screening" },
          allColumns,
        )!,
      ),
    ).toEqual(["ric", "marketCap", "pe", "pb", "dividendYield"]);
  });
  it("returns undefined when no set is active", () => {
    expect(
      getActiveColumnSetColumns({ columnSets: [] }, allColumns),
    ).toBeUndefined();
  });
});

describe("getColumnSetNameError", () => {
  it("validates names", () => {
    const { columnSets } = twoSets;
    expect(getColumnSetNameError("Value", columnSets)).toBeUndefined();
    expect(getColumnSetNameError("", columnSets)).toBe("Enter a name");
    expect(getColumnSetNameError(" WATCHLIST ", columnSets)).toBe(
      "A column set with this name already exists",
    );
    expect(
      getColumnSetNameError("Watchlist", columnSets, "Watchlist"),
    ).toBeUndefined();
  });
});

describe("ColumnModel.replaceSelectedColumns", () => {
  it("keeps the descriptors of columns already selected", () => {
    const resized = { name: "ric", width: 200 };
    const columnModel = new ColumnModel(allColumns, [resized]);
    columnModel.replaceSelectedColumns(
      ["pe", "ric"],
      ColumnChangeSource.ColumnSet,
    );
    expect(columnModel.selectedColumns).toEqual([{ name: "pe" }, resized]);
  });
  it("does not notify when nothing changes", () => {
    const columnModel = new ColumnModel(allColumns, byName("ric"));
    const onChange = vi.fn();
    columnModel.on("change", onChange);
    columnModel.replaceSelectedColumns(["ric"], ColumnChangeSource.ColumnSet);
    expect(onChange).not.toHaveBeenCalled();
  });

  describe("duplicate", () => {
    it("saves a copy of a set and shows it", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      expect(columnSetModel.duplicate("Screening")).toBe("Screening copy");
      expect(columnSetModel.state.activeColumnSet).toBe("Screening copy");
      expect(columnSetModel.activeColumnSet?.columns).toEqual(
        twoSets.columnSets[1].columns,
      );
      expect(names(columnModel.selectedColumns)).toEqual(
        twoSets.columnSets[1].columns,
      );
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "created");
    });

    it("names a copy so it is unique", () => {
      const { columnSetModel } = createModels(twoSets);
      columnSetModel.duplicate("Watchlist");
      expect(columnSetModel.duplicate("Watchlist")).toBe("Watchlist copy 2");
      expect(getColumnSetCopyName("Watchlist", columnSetModel.columnSets)).toBe(
        "Watchlist copy 3",
      );
    });
  });

  describe("setColumnSets", () => {
    it("takes sets changed elsewhere, and the columns of the active set", () => {
      const { columnModel, columnSetModel, onChange } = createModels(twoSets);
      const edited = [
        { ...twoSets.columnSets[0], columns: ["ric", "last"] },
        twoSets.columnSets[1],
      ];
      columnSetModel.setColumnSets(edited);
      expect(columnSetModel.columnSets).toEqual(edited);
      expect(columnSetModel.state.activeColumnSet).toBe("Watchlist");
      expect(names(columnModel.selectedColumns)).toEqual(["ric", "last"]);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(columnSetModel.state, "updated");
    });

    it("leaves no set active when the active set was deleted elsewhere", () => {
      const { columnModel, columnSetModel } = createModels(twoSets);
      columnSetModel.setColumnSets([twoSets.columnSets[1]]);
      expect(columnSetModel.state.activeColumnSet).toBeUndefined();
      expect(names(columnModel.selectedColumns)).toEqual(
        twoSets.columnSets[0].columns,
      );
    });

    it("does nothing when the sets are unchanged", () => {
      const { columnSetModel, onChange } = createModels(twoSets);
      columnSetModel.setColumnSets(
        JSON.parse(JSON.stringify(twoSets.columnSets)),
      );
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});

describe("column settings", () => {
  const bid = (columnModel: ColumnModel) =>
    columnModel.selectedColumns.find(({ name }) => name === "bid");

  it("apply wherever the column is shown, by default", () => {
    const { columnModel, columnSetModel, onChange } = createModels(twoSets);
    expect(columnSetModel.getColumnSettingsScope("bid")).toBe("always");
    columnSetModel.updateColumn({ name: "bid", label: "Bid price" });
    expect(bid(columnModel)?.label).toBe("Bid price");
    expect(columnSetModel.state.columnSettings).toEqual({
      bid: { label: "Bid price" },
    });
    expect(onChange).toHaveBeenLastCalledWith(
      columnSetModel.state,
      "column-settings",
    );
    expect(columnSetModel.isModified).toBe(false);
  });

  it("apply to a column not in view, shown when it is", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.updateColumn({ name: "pe", width: 60 });
    columnSetModel.setActiveColumnSet("Screening");
    expect(
      columnModel.selectedColumns.find(({ name }) => name === "pe")?.width,
    ).toBe(60);
  });

  it("kept to the set in view, change it and enable Save and Revert", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.setColumnSettingsScope("bid", "column-set");
    expect(columnSetModel.getColumnSettingsScope("bid")).toBe("column-set");
    columnSetModel.updateColumn({ name: "bid", label: "Bid (watch)" });
    expect(bid(columnModel)?.label).toBe("Bid (watch)");
    expect(columnSetModel.state.columnSettings).toBeUndefined();
    expect(columnSetModel.isModified).toBe(true);

    columnSetModel.save();
    expect(columnSetModel.isModified).toBe(false);
    expect(columnSetModel.activeColumnSet?.columnSettings).toEqual({
      bid: { label: "Bid (watch)" },
    });
  });

  it("kept to a set, are not shown with another set", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.updateColumn({ name: "ric", label: "RIC" });
    columnSetModel.setColumnSettingsScope("ric", "column-set");
    columnSetModel.updateColumn({ name: "ric", label: "Watch RIC" });
    columnSetModel.setActiveColumnSet("Screening");
    expect(columnModel.selectedColumns[0].label).toBe("RIC");
    columnSetModel.setActiveColumnSet("Watchlist");
    expect(columnModel.selectedColumns[0].label).toBe("Watch RIC");
  });

  it("back to Always, show the column's own settings again", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.setColumnSettingsScope("bid", "column-set");
    columnSetModel.updateColumn({ name: "bid", label: "Bid (watch)" });
    columnSetModel.setColumnSettingsScope("bid", "always");
    expect(bid(columnModel)?.label).toBeUndefined();
    expect(columnSetModel.activeColumnSet?.columnSettings).toBeUndefined();
  });

  it("Revert restores the set's saved column settings", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.setColumnSettingsScope("bid", "column-set");
    columnSetModel.updateColumn({ name: "bid", width: 80 });
    columnSetModel.revertToSaved();
    expect(columnSetModel.isModified).toBe(false);
    expect(columnSetModel.getColumnSettingsScope("bid")).toBe("always");
    expect(bid(columnModel)?.width).toBeUndefined();
  });

  it("getActiveColumnSetColumns applies both", () => {
    const state: ColumnSetsState = {
      ...twoSets,
      columnSettings: { bid: { label: "Bid" }, ask: { label: "Ask" } },
      columnSets: [
        { ...twoSets.columnSets[0], columnSettings: { ask: { width: 70 } } },
        twoSets.columnSets[1],
      ],
    };
    const columns = getActiveColumnSetColumns(state, allColumns);
    expect(columns?.find(({ name }) => name === "bid")).toEqual({
      name: "bid",
      label: "Bid",
    });
    expect(columns?.find(({ name }) => name === "ask")).toEqual({
      name: "ask",
      width: 70,
    });
  });
});

describe("updateColumns", () => {
  it("changes several columns in one change", () => {
    const { columnModel, columnSetModel, onChange } = createModels(twoSets);
    onChange.mockClear();
    columnSetModel.updateColumns([
      { name: "bid", width: 70 },
      { name: "ask", width: 70 },
    ]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(
      columnModel.selectedColumns
        .filter(({ name }) => name === "bid" || name === "ask")
        .map(({ width }) => width),
    ).toEqual([70, 70]);
  });

  it("keeps each column's settings where they belong", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.setColumnSettingsScope(["bid"], "column-set");
    columnSetModel.updateColumns([
      { name: "bid", align: "left" },
      { name: "ask", align: "left" },
    ]);
    expect(columnSetModel.activeColumnSet?.columnSettings).toEqual({
      bid: { align: "left" },
    });
    expect(columnSetModel.state.columnSettings).toEqual({
      ask: { align: "left" },
    });
    expect(columnSetModel.isModified).toBe(true);
    columnSetModel.setActiveColumnSet("Screening");
    columnSetModel.setActiveColumnSet("Watchlist");
    expect(
      columnModel.selectedColumns.find(({ name }) => name === "bid")?.align,
    ).toBe("left");
  });

  it("sets the scope of several columns", () => {
    const { columnSetModel } = createModels(twoSets);
    columnSetModel.setColumnSettingsScope(["bid", "ask"], "column-set");
    expect(columnSetModel.getColumnSettingsScope("bid")).toBe("column-set");
    expect(columnSetModel.getColumnSettingsScope("ask")).toBe("column-set");
    columnSetModel.setColumnSettingsScope(["bid", "ask"], "always");
    expect(columnSetModel.activeColumnSet?.columnSettings).toBeUndefined();
  });
});

describe("highlightColumns", () => {
  it("marks the columns selected, without making it a setting", () => {
    const { columnModel, columnSetModel } = createModels(twoSets);
    columnSetModel.highlightColumns(["bid"]);
    expect(
      columnModel.selectedColumns
        .filter(({ selected }) => selected)
        .map(({ name }) => name),
    ).toEqual(["bid"]);
    expect(columnSetModel.state.columnSettings).toBeUndefined();
    columnSetModel.highlightColumns([]);
    expect(columnModel.selectedColumns.some(({ selected }) => selected)).toBe(
      false,
    );
  });
});
