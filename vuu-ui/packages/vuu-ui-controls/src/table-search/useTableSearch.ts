import type { DataSource } from "@vuu-ui/vuu-data-types";
import {
  type FormEventHandler,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { TableSearchProps } from "./TableSearch";

export interface TableSearchHookProps
  extends Pick<TableSearchProps, "searchColumns" | "baseFilter"> {
  dataSource: DataSource;
  label?: string;
}

/**
 * The filter applied by a TableSearch: the base filter, which is always
 * applied, and the filter from the search text. Either may be empty.
 */
export const getTableSearchFilter = (baseFilter = "", searchFilter = "") =>
  [baseFilter, searchFilter]
    .filter((filter) => filter !== "")
    .map((filter) => `(${filter})`)
    .join(" and ");

export const useTableSearch = ({
  baseFilter = "",
  dataSource,
  searchColumns,
}: TableSearchHookProps) => {
  const [searchState, setSearchState] = useState<{
    searchText: string;
    filter: string;
  }>({ searchText: "", filter: "" });

  const searchFilterPattern = useMemo(
    () =>
      searchColumns.map((col) => `${col} contains "__VALUE__"`).join(" or "),
    [searchColumns],
  );

  const handleChange = useCallback<FormEventHandler>(
    (evt) => {
      const { value } = evt.target as HTMLInputElement;
      const filter =
        value === "" ? "" : searchFilterPattern.replaceAll("__VALUE__", value);
      setSearchState({
        searchText: value,
        filter,
      });
    },
    [searchFilterPattern],
  );

  useEffect(() => {
    const filter = getTableSearchFilter(baseFilter, searchState.filter);
    if ((dataSource.filter?.filter ?? "") !== filter) {
      dataSource.filter = { filter };
    }
  }, [baseFilter, dataSource, searchState.filter]);

  return {
    dataSource,
    onChange: handleChange,
    searchState,
  };
};
