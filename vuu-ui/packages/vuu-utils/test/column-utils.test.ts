//Testing for issue #639
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { RuntimeColumnDescriptor } from "@vuu-ui/vuu-table-types";
import { describe, expect, it } from "vitest";
import {
  addColumnToSubscribedColumns,
  applyGroupByToColumns,
  applyRuntimeColumnWidthsToConfig,
  flattenColumnGroup,
  applyWidthToColumns,
  getColumnsInViewport,
  getTableHeadings,
  isDataValueEditable,
  isTextColumnInSchema,
  isValidPinLocation,
  NO_HEADINGS,
} from "../src/column-utils";

describe("isDataValueEditable", () => {
  it("uses the boolean value for inserts and updates", () => {
    expect(isDataValueEditable({ editable: true }, "insert")).toBe(true);
    expect(isDataValueEditable({ editable: true }, "update")).toBe(true);
    expect(isDataValueEditable({ editable: false }, "insert")).toBe(false);
    expect(isDataValueEditable({}, "insert")).toBe(false);
    expect(isDataValueEditable({}, "update")).toBe(false);
  });

  it("uses the default when editable is undefined", () => {
    expect(isDataValueEditable({}, "insert", true)).toBe(true);
    expect(isDataValueEditable({ editable: undefined }, "update", true)).toBe(
      true,
    );
  });

  it("uses operation-specific permissions", () => {
    const dataDescriptor = { editable: { insert: true, update: false } };
    expect(isDataValueEditable(dataDescriptor, "insert")).toBe(true);
    expect(isDataValueEditable(dataDescriptor, "update")).toBe(false);
  });
});

describe("getTableHeadings", () => {
  const column = (
    name: string,
    heading?: string[],
    hidden = false,
  ): RuntimeColumnDescriptor =>
    ({ heading, hidden, name, width: 100 }) as RuntimeColumnDescriptor;

  it("returns NO_HEADINGS when no column has a heading", () => {
    expect(getTableHeadings([column("a"), column("b")])).toBe(NO_HEADINGS);
  });

  it("merges adjacent columns with the same heading", () => {
    expect(
      getTableHeadings([
        column("a", ["Group 1"]),
        column("b", ["Group 1"]),
        column("c", ["Group 2"]),
      ]),
    ).toEqual([
      [
        { label: "Group 1", width: 200 },
        { label: "Group 2", width: 100 },
      ],
    ]);
  });

  it("skips hidden columns", () => {
    expect(
      getTableHeadings([
        column("a", ["Group 1"]),
        column("b", ["Group 1"], true),
        column("c", ["Group 2"]),
      ]),
    ).toEqual([
      [
        { label: "Group 1", width: 100 },
        { label: "Group 2", width: 100 },
      ],
    ]);
  });

  it("starts each heading row with a new heading", () => {
    expect(
      getTableHeadings([
        column("a", ["Top", "Left"]),
        column("b", ["Top", "Top"]),
      ]),
    ).toEqual([
      [{ label: "Top", width: 200 }],
      [
        { label: "Left", width: 100 },
        { label: "Top", width: 100 },
      ],
    ]);
  });

  it("adds the selection bookend width to the first and last heading", () => {
    expect(
      getTableHeadings(
        [
          column("a", ["Group 1"]),
          column("b", ["Group 2"]),
          column("c", ["Group 3"]),
        ],
        4,
      ),
    ).toEqual([
      [
        { label: "Group 1", width: 104 },
        { label: "Group 2", width: 100 },
        { label: "Group 3", width: 104 },
      ],
    ]);
  });
});

describe("applyWidthToColumns", () => {
  describe("static layouts", () => {
    it("defaults to static layout, all width applied by user", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "id", label: "ID", width: 100 },
        { name: "id", label: "ID", width: 100 },
        { name: "id", label: "ID", width: 100 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "static",
      });
      expect(result).toEqual(columns);
    });
    it("defaulting to static but pass default width of 80", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "id", label: "ID", width: 80 },
        { name: "id", label: "ID", width: 80 },
        { name: "id", label: "ID", width: 80 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "static",
        defaultWidth: 80,
      });
      expect(result).toEqual([
        { name: "id", label: "ID", width: 80 },
        { name: "id", label: "ID", width: 80 },
        { name: "id", label: "ID", width: 80 },
      ]);
    });
    it("defaults to static when width exceeds available width", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "id", label: "ID", width: 400 },
        { name: "id", label: "ID", width: 300 },
        { name: "id", label: "ID", width: 500 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "static",
      });
      expect(result).toEqual(columns);
    });
  });
  describe("Fit layouts", () => {
    it("stretches column widths to fit available space when total column width is less than available width", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 80 },
        { name: "ID", label: "id", width: 80 },
        { name: "ID", label: "id", width: 80 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
      ]);
    });
    it("squeezes columns widths to fit the available space when the total column width is greater than available width", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 120 },
        { name: "ID", label: "id", width: 120 },
        { name: "ID", label: "id", width: 120 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
      ]);
    });
    it("squeezes columns widths of some columns, when the total column width is greater than available width, one column minWidth", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 120 },
        { name: "ID", label: "id", width: 120, minWidth: 120 },
        { name: "ID", label: "id", width: 120 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 90 },
        { name: "ID", label: "id", width: 120, minWidth: 120 },
        { name: "ID", label: "id", width: 90 },
      ]);
    });
    it("applies fit layout when the total column width is greater than available width, two have a minWidth", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 120 },
        { name: "ID", label: "id", width: 120, minWidth: 105 },
        { name: "ID", label: "id", width: 120, minWidth: 110 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 85 },
        { name: "ID", label: "id", width: 105, minWidth: 105 },
        { name: "ID", label: "id", width: 110, minWidth: 110 },
      ]);
    });
    it("does not change columns when columns fit", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 80, maxWidth: 150 },
        { name: "ID", label: "id", width: 80, maxWidth: 150 },
        { name: "ID", label: "id", width: 80, maxWidth: 150 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100, maxWidth: 150 },
        { name: "ID", label: "id", width: 100, maxWidth: 150 },
        { name: "ID", label: "id", width: 100, maxWidth: 150 },
      ]);
    });
    it("applies fit layout when the total column width is less than the available width, and one column has maxWidth", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 70 },
        { name: "ID", label: "id", width: 70, maxWidth: 150 },
        { name: "ID", label: "id", width: 70 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100, maxWidth: 150 },
        { name: "ID", label: "id", width: 100 },
      ]);
    });
    it("applies fit layout when the total column width is less than the available width, and two column has maxWidth", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 90, maxWidth: 120 },
        { name: "ID", label: "id", width: 90, maxWidth: 110 },
        { name: "ID", label: "id", width: 90 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100, maxWidth: 120 },
        { name: "ID", label: "id", width: 100, maxWidth: 110 },
        { name: "ID", label: "id", width: 100 },
      ]);
    });
    it("applies defaultMinWidth when minWidth is not provided"),
      () => {
        const columns: Partial<RuntimeColumnDescriptor>[] = [
          { name: "ID", label: "id", width: 100 },
          { name: "ID", label: "id" },
          { name: "ID", label: "id" },
        ];
        const result = applyWidthToColumns(
          columns as RuntimeColumnDescriptor[],
          {
            columnLayout: "fit",
            availableWidth: 300,
            defaultMinWidth: 50,
          },
        );
        expect(result).toEqual([
          { name: "ID", label: "id", width: 50 },
          { name: "ID", label: "id", width: 50 },
          { name: "ID", label: "id", width: 60 },
        ]);
      };
    it("applies defaultMaxWidth when maxWidth is not exceeded"),
      () => {
        const columns: Partial<RuntimeColumnDescriptor>[] = [
          { name: "ID", label: "id", width: 100 },
          { name: "ID", label: "id", width: 150, maxWidth: 250 },
          { name: "ID", label: "id", width: 100 },
        ];
        const result = applyWidthToColumns(
          columns as RuntimeColumnDescriptor[],
          {
            columnLayout: "fit",
            availableWidth: 500,
            defaultMaxWidth: 250,
          },
        );
        expect(result).toEqual([
          { name: "ID", label: "id", width: 100 },
          { name: "ID", label: "id", width: 150, maxWidth: 200 },
          { name: "ID", label: "id", width: 150, maxWidth: 250 },
        ]);
      };
    it("applies defaultMaxWidth when no maxWidth is provided", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 150 },
        { name: "ID", label: "id", width: 100 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 500,
        defaultMaxWidth: 200,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 150 },
        { name: "ID", label: "id", width: 200 },
        { name: "ID", label: "id", width: 150 },
      ]);
    });

    it("Equally assigns surplus when no minWidth and no maxWidth is provided", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 500,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 167 },
        { name: "ID", label: "id", width: 167 },
        { name: "ID", label: "id", width: 166 },
      ]);
    });

    it("grows one column to fit available space where we only have two columns and one is non-resizeable", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 50, maxWidth: 50 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 250 },
        { name: "ID", label: "id", width: 50, maxWidth: 50 },
      ]);
    });

    it("grows single column to fit available space where we only have one column and a custom maxWidth", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 100 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 300,
        defaultMaxWidth: 500,
      });
      expect(result).toEqual([{ name: "ID", label: "id", width: 300 }]);
    });

    describe("WHEN total min widths exceed available size", () => {
      const columns = [
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 120, minWidth: 80 },
        { name: "ID", label: "id", width: 25 },
      ] as RuntimeColumnDescriptor[];

      it("THEN columns are assigned min width, narrower columns are unchanged", () => {
        const result = applyWidthToColumns(columns, {
          columnLayout: "fit",
          availableWidth: 150,
        });
        expect(result).toEqual([
          { name: "ID", label: "id", width: 50 },
          { name: "ID", label: "id", width: 80, minWidth: 80 },
          { name: "ID", label: "id", width: 25 },
        ]);
      });

      it("THEN columns are unchanged when available size is not yet known", () => {
        const result = applyWidthToColumns(columns, {
          columnLayout: "fit",
          availableWidth: 0,
        });
        expect(result).toEqual(columns);
      });
    });

    describe("WHEN available size exceeds total max widths", () => {
      it("THEN all columns are assigned max width", () => {
        const columns: Partial<RuntimeColumnDescriptor>[] = [
          { name: "ID", label: "id" },
          { name: "ID", label: "id" },
          { name: "ID", label: "id" },
        ];
        const result = applyWidthToColumns(
          columns as RuntimeColumnDescriptor[],
          {
            columnLayout: "fit",
            availableWidth: 1000,
          },
        );
        expect(result).toEqual([
          { name: "ID", label: "id", width: 250 },
          { name: "ID", label: "id", width: 250 },
          { name: "ID", label: "id", width: 250 },
        ]);
      });
    });
  });
  describe("Flex Layout", () => {
    it("applies flex layout with excess width", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 200, flex: 1 },
        { name: "ID", label: "id", width: 200 },
        { name: "ID", label: "id", width: 200, flex: 1 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 700,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 250, flex: 1 },
        { name: "ID", label: "id", width: 200 },
        { name: "ID", label: "id", width: 250, flex: 1 },
      ]);
    });
    it("applies flex layout won one of five columns", () => {
      const columns: Partial<RuntimeColumnDescriptor>[] = [
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 200, flex: 1 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
      ];
      const result = applyWidthToColumns(columns as RuntimeColumnDescriptor[], {
        columnLayout: "fit",
        availableWidth: 500,
      });
      expect(result).toEqual([
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100, flex: 1 },
        { name: "ID", label: "id", width: 100 },
        { name: "ID", label: "id", width: 100 },
      ]);
    });

    describe("getColumnsInViewport", () => {
      const allColumns = [
        { name: "1", width: 100 },
        { name: "2", width: 100 },
        { name: "3", width: 100 },
        { name: "4", width: 100 },
        { name: "5", width: 100 },
        { name: "6", width: 100 },
        { name: "7", width: 100 },
        { name: "8", width: 100 },
        { name: "9", width: 100 },
      ] as RuntimeColumnDescriptor[];
      //   describe("WHEN at leftmost scroll position", () => {
      describe("WHEN all columns fit within viewport, with space to spare", () => {
        it("THEN all columns are returned", () => {
          const columns = allColumns.slice(0, 3);
          expect(getColumnsInViewport(columns, 0, 500)).toEqual([columns, 0]);
        });
      });
      describe("WHEN all columns fit exactly within viewport", () => {
        it("THEN all columns are returned", () => {
          const columns = allColumns.slice(0, 5);
          expect(getColumnsInViewport(columns, 0, 500)).toEqual([columns, 0]);
        });
      });
      describe("WHEN all columns do not quite fit within viewport (within 200px tolerance)", () => {
        it("THEN all columns are returned", () => {
          const columns = allColumns.slice(0, 6);
          expect(getColumnsInViewport(columns, 0, 500)).toEqual([columns, 0]);
        });
      });
      describe("WHEN columns extends well beyond the viewport", () => {
        it("THEN not all columns are returned", () => {
          const columns = allColumns;
          expect(getColumnsInViewport(columns, 0, 500)).toEqual([
            columns.slice(0, 6),
            0,
          ]);
        });
        describe("AND some columns are pinned right", () => {
          const columns = [
            { name: "1", width: 100 },
            { name: "2", width: 100 },
            { name: "3", width: 100 },
            { name: "4", width: 100 },
            { name: "5", width: 100 },
            { name: "6", width: 100 },
            { name: "7", width: 100 },
            { name: "8", width: 100 },
            { name: "9", width: 100, pin: "right" },
          ] as RuntimeColumnDescriptor[];
          it("THEN pinned columns are always included", () => {
            expect(getColumnsInViewport(columns, 0, 500)).toEqual([
              columns.slice(0, 6).concat([
                {
                  name: "9",
                  width: 100,
                  pin: "right",
                } as RuntimeColumnDescriptor,
              ]),
              0,
            ]);
          });
        });
      });
      describe("WHEN somewhere in middle of scrollable content", () => {
        it("THEN only columns within visibleviewport are returned", () => {
          const columns = allColumns;
          expect(getColumnsInViewport(columns, 300, 600)).toEqual([
            columns.slice(2, 7),
            200,
          ]);
        });
      });
      describe("WHEN at end of scrollable content", () => {
        it("THEN only columns within visibleviewport are returned", () => {
          const columns = allColumns;
          expect(getColumnsInViewport(columns, 500, 900)).toEqual([
            columns.slice(4),
            400,
          ]);
        });
        describe("AND some columns are pinned left", () => {
          const columns = [
            { name: "1", width: 100, pin: "left" },
            { name: "2", width: 100 },
            { name: "3", width: 100 },
            { name: "4", width: 100 },
            { name: "5", width: 100 },
            { name: "6", width: 100 },
            { name: "7", width: 100 },
            { name: "8", width: 100 },
            { name: "9", width: 100 },
          ] as RuntimeColumnDescriptor[];
          it("THEN pinned columns are always included", () => {
            expect(getColumnsInViewport(columns, 500, 900)).toEqual([
              [
                {
                  name: "1",
                  width: 100,
                  pin: "left",
                } as RuntimeColumnDescriptor,
              ].concat(columns.slice(4)),
              300,
            ]);
          });
        });
      });
    });
  });
});

describe("addColumnToSubscribedColumns", () => {
  it("throws when column to be added is not in available", () => {
    expect(() =>
      addColumnToSubscribedColumns([], [], "vuuCreatedTimestamp"),
    ).toThrowError(
      "[column-utils] addColumnToSubscribedColumns column vuuCreatedTimestamp is not available",
    );
    expect(() =>
      addColumnToSubscribedColumns(
        [{ name: "price" }],
        [{ name: "price", serverDataType: "double" }],
        "vuuCreatedTimestamp",
      ),
    ).toThrowError(
      "[column-utils] addColumnToSubscribedColumns column vuuCreatedTimestamp is not available",
    );
  });
  it("throws when column to be added is already subscribed", () => {
    expect(() =>
      addColumnToSubscribedColumns(
        [{ name: "price" }],
        [{ name: "price", serverDataType: "double" }],
        "price",
      ),
    ).toThrowError(
      "[column-utils], addColumnToSubscribedColumns column price is already subscribed",
    );
  });

  it("adds new columns to end of subscribed columns", () => {
    expect(
      addColumnToSubscribedColumns(
        [
          { name: "price", serverDataType: "double" },
          { name: "quantity", serverDataType: "long" },
        ],
        [
          { name: "price", serverDataType: "double" },
          { name: "quantity", serverDataType: "long" },
          { name: "lotSize", serverDataType: "long" },
          { name: "vuuCreatedTimestamp", serverDataType: "long" },
        ],
        "vuuCreatedTimestamp",
      ),
    ).toEqual([
      { name: "price", serverDataType: "double" },
      { name: "quantity", serverDataType: "long" },
      { name: "vuuCreatedTimestamp", serverDataType: "long" },
    ]);
  });
  it("ignores sort order of subscribed columns", () => {
    expect(
      addColumnToSubscribedColumns(
        [
          { name: "quantity", serverDataType: "long" },
          { name: "price", serverDataType: "double" },
        ],
        [
          { name: "price", serverDataType: "double" },
          { name: "quantity", serverDataType: "long" },
          { name: "lotSize", serverDataType: "long" },
          { name: "vuuCreatedTimestamp", serverDataType: "long" },
        ],
        "vuuCreatedTimestamp",
      ),
    ).toEqual([
      { name: "quantity", serverDataType: "long" },
      { name: "price", serverDataType: "double" },
      { name: "vuuCreatedTimestamp", serverDataType: "long" },
    ]);
  });
});

describe("applyRuntimeColumnWidthsToConfig", () => {
  it("does not leak group column into config, uses widths of grouped columns", () => {
    const runtimeColumns = [
      {
        name: "group-col",
        isGroup: true,
        width: 300,
        columns: [{ name: "ccy", width: 120 }],
      },
      { name: "price", width: 80 },
    ] as unknown as RuntimeColumnDescriptor[];

    const config = applyRuntimeColumnWidthsToConfig(
      {
        columnLayout: "fit",
        columns: [{ name: "ccy" }, { name: "price" }, { name: "qty" }],
      },
      runtimeColumns,
    );
    expect(config).toEqual({
      columnLayout: "manual",
      columns: [
        { name: "ccy", width: 120 },
        { name: "price", width: 80 },
        { name: "qty", width: 100 },
      ],
    });
  });
});

describe("isTextColumnInSchema", () => {
  const tableSchema: TableSchema = {
    columns: [
      { name: "ric", serverDataType: "string" },
      { name: "side", serverDataType: "char" },
      { name: "price", serverDataType: "double" },
      { name: "quantity", serverDataType: "long" },
    ],
    key: "ric",
    table: { module: "TEST", table: "instruments" },
  };

  it("is true for string and char columns", () => {
    expect(isTextColumnInSchema(tableSchema, "ric")).toBe(true);
    expect(isTextColumnInSchema(tableSchema, "side")).toBe(true);
  });

  it("is false for numeric columns", () => {
    expect(isTextColumnInSchema(tableSchema, "price")).toBe(false);
    expect(isTextColumnInSchema(tableSchema, "quantity")).toBe(false);
  });

  it("treats a column not in the schema as text", () => {
    expect(isTextColumnInSchema(tableSchema, "unknown")).toBe(true);
  });
});

describe("isValidPinLocation", () => {
  it("accepts left and right", () => {
    expect(isValidPinLocation("left")).toBe(true);
    expect(isValidPinLocation("right")).toBe(true);
  });
  it("rejects floating and empty", () => {
    expect(isValidPinLocation("floating")).toBe(false);
    expect(isValidPinLocation("")).toBe(false);
  });
});

describe("flattenColumnGroup", () => {
  const column = (name: string, ariaColIndex: number, hidden = false) =>
    ({
      ariaColIndex,
      hidden,
      label: name,
      name,
      originalIdx: ariaColIndex,
      width: 100,
    }) as RuntimeColumnDescriptor;

  const columns = [
    column("ric", 1),
    column("currency", 2),
    column("price", 3),
  ];

  it("restores the grouped columns to their positions, indexed as they were before grouping", () => {
    const grouped = applyGroupByToColumns({
      availableWidth: 1000,
      columns,
      groupBy: ["currency"],
    });
    expect(grouped.map((c) => [c.name, c.ariaColIndex])).toEqual([
      ["group-col", 1],
      ["ric", 2],
      ["price", 3],
    ]);

    expect(
      flattenColumnGroup(grouped).map((c) => [c.name, c.ariaColIndex]),
    ).toEqual([
      ["ric", 1],
      ["currency", 2],
      ["price", 3],
    ]);
  });

  it("leaves hidden columns out of the index", () => {
    const withHidden = [
      column("ric", 1),
      column("bbg", -1, true),
      column("currency", 2),
      column("price", 3),
    ];
    const grouped = applyGroupByToColumns({
      availableWidth: 1000,
      columns: withHidden,
      groupBy: ["currency"],
    });
    expect(
      flattenColumnGroup(grouped).map((c) => [c.name, c.ariaColIndex]),
    ).toEqual([
      ["ric", 1],
      ["bbg", -1],
      ["currency", 2],
      ["price", 3],
    ]);
  });
});
