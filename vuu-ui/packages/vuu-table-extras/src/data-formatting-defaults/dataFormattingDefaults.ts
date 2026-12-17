import type { VuuColumnDataType } from "@vuu-ui/vuu-protocol-types";
import type {
  ColumnDescriptor,
  ColumnTypeFormatting,
  ColumnTypeRendering,
} from "@vuu-ui/vuu-table-types";
import { getDefaultColumnType, isTypeDescriptor } from "@vuu-ui/vuu-utils";

/** The defaults for columns of one data type. */
export interface DataTypeDefaults {
  align?: "left" | "right";
  formatting?: ColumnTypeFormatting;
  renderer?: ColumnTypeRendering;
  width?: number;
}

/** Defaults for columns that don't set their own, by server data type. */
export type DataFormattingDefaults = Partial<
  Record<VuuColumnDataType, DataTypeDefaults>
>;

/** The data types offered defaults, in the order they are offered. */
export const DEFAULTABLE_DATA_TYPES: readonly VuuColumnDataType[] = [
  "double",
  "long",
  "int",
  "string",
  "char",
  "boolean",
  "epochtimestamp",
  "epochtimestampnano",
];

const isEmpty = (obj: object | undefined) =>
  obj === undefined || Object.keys(obj).length === 0;

const sameJson = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * A column with the defaults of its data type, where it doesn't set its
 * own: width, alignment, each formatting value and the renderer. Returns
 * the column itself when no default applies.
 */
export const applyDataTypeDefaults = <T extends ColumnDescriptor>(
  column: T,
  defaults: DataFormattingDefaults | undefined,
): T => {
  const { serverDataType } = column;
  const typeDefaults = serverDataType ? defaults?.[serverDataType] : undefined;
  if (typeDefaults === undefined) {
    return column;
  }
  const { align, formatting, renderer, width } = typeDefaults;
  let result = column;
  if (column.width === undefined && width !== undefined) {
    result = { ...result, width };
  }
  if (column.align === undefined && align !== undefined) {
    result = { ...result, align };
  }
  if (!isEmpty(formatting) || renderer) {
    const type = isTypeDescriptor(column.type)
      ? column.type
      : { name: column.type ?? getDefaultColumnType(serverDataType) };
    const mergedFormatting = { ...formatting, ...type.formatting };
    const mergedRenderer = type.renderer ?? renderer;
    if (
      !sameJson(mergedFormatting, type.formatting ?? {}) ||
      mergedRenderer !== type.renderer
    ) {
      result = {
        ...result,
        type: {
          ...type,
          formatting: mergedFormatting,
          ...(mergedRenderer ? { renderer: mergedRenderer } : undefined),
        },
      };
    }
  }
  return result;
};

/**
 * A column without the values its data type's defaults gave it, e.g. to
 * save the column's own settings and not the defaults.
 */
export const removeDataTypeDefaults = <T extends ColumnDescriptor>(
  column: T,
  defaults: DataFormattingDefaults | undefined,
): T => {
  const { serverDataType } = column;
  const typeDefaults = serverDataType ? defaults?.[serverDataType] : undefined;
  if (typeDefaults === undefined) {
    return column;
  }
  const { align, formatting = {}, renderer, width } = typeDefaults;
  const result: T = { ...column };
  if (width !== undefined && result.width === width) delete result.width;
  if (align !== undefined && result.align === align) delete result.align;
  if (isTypeDescriptor(result.type)) {
    const {
      formatting: ownFormatting,
      renderer: ownRenderer,
      ...type
    } = result.type;
    const remaining = Object.fromEntries(
      Object.entries(ownFormatting ?? {}).filter(
        ([key, value]) =>
          !sameJson(value, formatting[key as keyof ColumnTypeFormatting]),
      ),
    );
    const keepRenderer =
      ownRenderer !== undefined && !sameJson(ownRenderer, renderer);
    result.type = {
      ...type,
      ...(isEmpty(remaining) ? undefined : { formatting: remaining }),
      ...(keepRenderer ? { renderer: ownRenderer } : undefined),
    };
  }
  return result;
};
