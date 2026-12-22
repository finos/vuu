import { describe, expect, it } from "vitest";
import {
  validateCsvAgainstSchema,
  CsvValidationErrorEnum,
} from "../../src/csv-upload/parse/csv-schema-validation";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { CsvParseResult } from "../../src/csv-upload/parse/csv-parse";

const makeSchema = (overrides: Partial<TableSchema> = {}): TableSchema =>
  ({
    key: "id",
    columns: [
      { name: "id", serverDataType: "string" },
      { name: "count", serverDataType: "int" },
      { name: "price", serverDataType: "double" },
      { name: "label", serverDataType: "string" },
    ],
    table: { module: "TEST", table: "items" },
    ...overrides,
  }) as unknown as TableSchema;

const makeParsed = (header: string[], rows: string[][]): CsvParseResult => ({
  header,
  rows,
});

describe("validateCsvAgainstSchema", () => {
  it("passes a valid CSV with no errors", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(
        ["id", "count", "price", "label"],
        [
          ["a1", "10", "1.5", "foo"],
          ["a2", "20", "2.5", "bar"],
        ],
      ),
      makeSchema(),
    );

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toEqual([
      { id: "a1", count: 10, price: 1.5, label: "foo" },
      { id: "a2", count: 20, price: 2.5, label: "bar" },
    ]);
  });

  it("adds a file error when the key column is absent from the CSV header", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["count", "label"], [["10", "foo"]]),
      makeSchema(),
    );

    expect(result.errorMap.fileErrors["id"]).toContain(
      CsvValidationErrorEnum.MISSING_KEY_COLUMN,
    );
  });

  it("does not require the key column when the server generates keys", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["count", "label"], [["10", "foo"]]),
      makeSchema(),
      { serverGeneratedKey: true },
    );

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toEqual([{ count: 10, label: "foo" }]);
  });

  it("does not require vuuRowNum in the CSV header when the schema key is vuuRowNum", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "count", "label"], [["a1", "10", "foo"]]),
      makeSchema({
        key: "vuuRowNum",
        columns: [
          { name: "vuuRowNum", serverDataType: "int" },
          { name: "id", serverDataType: "string" },
          { name: "count", serverDataType: "int" },
          { name: "label", serverDataType: "string" },
        ],
      }),
    );

    expect(result.errors).toHaveLength(0);
    expect(result.errorMap.fileErrors["vuuRowNum"]).toBeUndefined();
    expect(result.rows).toEqual([{ id: "a1", count: 10, label: "foo" }]);
  });

  it("adds a file error for each column that is not in the schema", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "unknown_col"], [["a1", "val"]]),
      makeSchema(),
    );

    expect(result.errorMap.fileErrors["unknown_col"]).toContain(
      CsvValidationErrorEnum.UNKNOWN_COLUMN,
    );
  });

  it("adds a file error when row count exceeds maxRows", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(
        ["id", "label"],
        [
          ["a1", "foo"],
          ["a2", "bar"],
          ["a3", "baz"],
        ],
      ),
      makeSchema(),
      { maxRows: 2 },
    );

    expect(result.errorMap.fileErrors["*"]).toContain(
      CsvValidationErrorEnum.MAX_ROWS_EXCEEDED,
    );
  });

  it("adds a row error for an empty non-string value", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "count"], [["a1", ""]]),
      makeSchema({
        columns: [
          { name: "id", serverDataType: "string" },
          { name: "count", serverDataType: "int", required: true },
        ] as any,
      }),
    );

    expect(result.errorMap.rowErrors[1]?.["count"]).toContain(
      CsvValidationErrorEnum.REQUIRED_FIELD_MISSING,
    );
    expect(result.errors[0].message).toBe(
      "This field is required and cannot be left blank",
    );
  });

  it("adds a row error for an empty string value in a required column", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "label"], [["a1", ""]]),
      makeSchema({
        columns: [
          { name: "id", serverDataType: "string" },
          { name: "label", serverDataType: "string", required: true },
        ] as any,
      }),
    );

    expect(result.errorMap.rowErrors[1]?.["label"]).toContain(
      CsvValidationErrorEnum.REQUIRED_FIELD_MISSING,
    );
    expect(result.errors[0].message).toBe(
      "This field is required and cannot be left blank",
    );
  });

  it("allows an empty string value for string columns when required is false", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "label"], [["a1", ""]]),
      makeSchema({
        columns: [
          { name: "id", serverDataType: "string" },
          { name: "count", serverDataType: "int" },
          { name: "price", serverDataType: "double" },
          { name: "label", serverDataType: "string", required: false },
        ] as any,
      }),
    );

    expect(result.errors).toHaveLength(0);
    expect(result.rows[0]?.["label"]).toBeUndefined();
  });

  it("allows an empty value for non-string columns when required is false", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "count"], [["a1", ""]]),
      makeSchema({
        columns: [
          { name: "id", serverDataType: "string" },
          { name: "count", serverDataType: "int", required: false },
        ] as any,
      }),
    );

    expect(result.errors).toHaveLength(0);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.["count"]).toBeUndefined();
  });

  it("adds a row error when a value cannot be coerced to the column type", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "count"], [["a1", "not-a-number"]]),
      makeSchema(),
    );

    expect(result.errorMap.rowErrors[1]?.["count"]).toContain(
      CsvValidationErrorEnum.TYPE_MISMATCH,
    );
    expect(result.errors[0].message).toBe(
      "'not-a-number' is not a valid whole number",
    );
  });

  it("returns correct column list from header", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(["id", "label"], [["a1", "foo"]]),
      makeSchema(),
    );

    expect(result.columns).toEqual(["id", "label"]);
  });

  it("excludes rows with errors from typedRows but still records the error", () => {
    const result = validateCsvAgainstSchema(
      makeParsed(
        ["id", "count"],
        [
          ["a1", "good"],
          ["a2", "42"],
        ],
      ),
      makeSchema(),
    );

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].rowNum).toBe(1);
    expect(result.rows).toHaveLength(2);
  });

  describe("custom validators", () => {
    it("fails validation with custom validation error when validator returns false", () => {
      const result = validateCsvAgainstSchema(
        makeParsed(["id", "count"], [["a1", "15"]]),
        makeSchema(),
        {
          validators: {
            count: (val) => Number(val) < 10,
          },
        },
      );

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rowNum).toBe(1);
      expect(result.errors[0].column).toBe("count");
      expect(result.errors[0].errorEnum).toBe(
        CsvValidationErrorEnum.CUSTOM_VALIDATION,
      );
      expect(result.errors[0].message).toBe(
        "Value '15' failed custom validation.",
      );
    });

    it("fails validation and outputs the custom error message returned, when it returns a string", () => {
      const result = validateCsvAgainstSchema(
        makeParsed(["id", "count"], [["a1", "15"]]),
        makeSchema(),
        {
          validators: {
            count: (val) => Number(val) < 10 || "Count must be less than 10.",
          },
        },
      );

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rowNum).toBe(1);
      expect(result.errors[0].column).toBe("count");
      expect(result.errors[0].errorEnum).toBe(
        CsvValidationErrorEnum.CUSTOM_VALIDATION,
      );
      expect(result.errors[0].message).toBe("Count must be less than 10.");
    });

    it("can access other column values in the same row during custom validation", () => {
      const result = validateCsvAgainstSchema(
        makeParsed(
          ["id", "label"],
          [
            ["a1", "valid_label"],
            ["special", "invalid_label"],
          ],
        ),
        makeSchema(),
        {
          validators: {
            label: (val, col, row) => {
              if (row.id === "special" && val === "invalid_label") {
                return "The label cannot be invalid_label when ID is special.";
              }
              return true;
            },
          },
        },
      );

      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].rowNum).toBe(2);
      expect(result.errors[0].column).toBe("label");
      expect(result.errors[0].message).toBe(
        "The label cannot be invalid_label when ID is special.",
      );
    });
  });
});
