import { Button, Input, ToggleButton, ToggleButtonGroup } from "@salt-ds/core";
import { useComponentCssInjection } from "@salt-ds/styles";
import { useWindow } from "@salt-ds/window";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import { Icon } from "@vuu-ui/vuu-ui-controls";
import cx from "clsx";
import {
  type HTMLAttributes,
  type SyntheticEvent,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getTypeFamily,
  TYPE_FAMILIES,
  type TypeFamily,
  tokenizeJsonLine,
} from "./schema-utils";

import tableSchemaViewerCss from "./TableSchemaViewer.css";

const classBase = "vuuTableSchemaViewer";

export type TableSchemaView = "table" | "json";

export interface TableSchemaViewerProps extends HTMLAttributes<HTMLDivElement> {
  /** The view shown first. Default "table". */
  defaultView?: TableSchemaView;
  tableSchema: TableSchema;
}

const COPIED_MS = 2000;

const formatNumber = (value: number) => value.toLocaleString();

/**
 * The schema of a Vuu table: its key, range limits and columns, as a table
 * or as the JSON the server sent, which Copy JSON copies to the clipboard.
 */
export const TableSchemaViewer = ({
  className,
  defaultView = "table",
  tableSchema,
  ...htmlAttributes
}: TableSchemaViewerProps) => {
  const targetWindow = useWindow();
  useComponentCssInjection({
    testId: "vuu-table-schema-viewer",
    css: tableSchemaViewerCss,
    window: targetWindow,
  });

  const { columns, key, rangeLimits, table } = tableSchema;
  const [view, setView] = useState<TableSchemaView>(defaultView);
  const [search, setSearch] = useState("");
  const [family, setFamily] = useState<TypeFamily | "all">("all");
  const [copied, setCopied] = useState(false);

  const json = useMemo(
    () => JSON.stringify(tableSchema, null, 2),
    [tableSchema],
  );
  const jsonLines = useMemo(() => json.split("\n"), [json]);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), COPIED_MS);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const copyJson = () => {
    navigator.clipboard.writeText(json).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };

  const familyCounts = useMemo(() => {
    const counts: Record<TypeFamily, number> = {
      boolean: 0,
      number: 0,
      text: 0,
      timestamp: 0,
    };
    for (const column of columns) counts[getTypeFamily(column)] += 1;
    return counts;
  }, [columns]);

  const searchText = search.trim().toLowerCase();
  const rows = columns
    .map((column, index) => ({ column, position: index + 1 }))
    .filter(
      ({ column }) =>
        (family === "all" || getTypeFamily(column) === family) &&
        column.name.toLowerCase().includes(searchText),
    );

  const handleViewChange = (evt: SyntheticEvent<HTMLButtonElement>) => {
    const button = (evt.target as HTMLElement).closest("button");
    if (button?.value === "table" || button?.value === "json") {
      setView(button.value);
    }
  };

  return (
    <div {...htmlAttributes} className={cx(classBase, className)}>
      <header className={`${classBase}-header`}>
        <div className={`${classBase}-title`}>
          <span className={`${classBase}-module`}>{table.module}</span>
          <h2 className={`${classBase}-table`}>{table.table}</h2>
        </div>
        <dl className={`${classBase}-meta`}>
          <div>
            <dt>Key</dt>
            <dd className={`${classBase}-code`}>{key}</dd>
          </div>
          <div>
            <dt>Columns</dt>
            <dd>{columns.length}</dd>
          </div>
          {rangeLimits ? (
            <div>
              <dt>Range limits</dt>
              <dd>
                {`end ${formatNumber(rangeLimits.maxRangeEnd)} · width ${formatNumber(rangeLimits.maxRangeWidth)}`}
              </dd>
            </div>
          ) : null}
          {table.session ? (
            <div>
              <dt>Session</dt>
              <dd className={`${classBase}-code`}>{table.session}</dd>
            </div>
          ) : null}
        </dl>
        <div className={`${classBase}-toolbar`}>
          <ToggleButtonGroup
            aria-label="View"
            onChange={handleViewChange}
            value={view}
          >
            <ToggleButton value="table">Table</ToggleButton>
            <ToggleButton value="json">JSON</ToggleButton>
          </ToggleButtonGroup>
          <Button
            appearance={copied ? "bordered" : "solid"}
            className={`${classBase}-copy`}
            onClick={copyJson}
            sentiment={copied ? "positive" : "accented"}
          >
            <Icon name={copied ? "tick" : "copy"} />
            {copied ? "Copied" : "Copy JSON"}
          </Button>
        </div>
      </header>

      {view === "table" ? (
        <div className={`${classBase}-tableView`}>
          <div className={`${classBase}-filters`}>
            <Input
              bordered
              className={`${classBase}-search`}
              inputProps={{ "aria-label": "Find column", spellCheck: false }}
              onChange={(evt) =>
                setSearch((evt.target as HTMLInputElement).value)
              }
              placeholder="Find column"
              startAdornment={<Icon name="search" />}
              value={search}
            />
            <div
              aria-label="Column type"
              className={`${classBase}-families`}
              role="group"
            >
              <ToggleButton
                onChange={() => setFamily("all")}
                selected={family === "all"}
                value="all"
              >
                {`All ${columns.length}`}
              </ToggleButton>
              {TYPE_FAMILIES.filter(({ family: f }) => familyCounts[f] > 0).map(
                ({ family: f, label }) => (
                  <ToggleButton
                    key={f}
                    onChange={() => setFamily(family === f ? "all" : f)}
                    selected={family === f}
                    value={f}
                  >
                    {`${label} ${familyCounts[f]}`}
                  </ToggleButton>
                ),
              )}
            </div>
          </div>
          <div className={`${classBase}-scroll`}>
            <table className={`${classBase}-columns`}>
              <thead>
                <tr>
                  <th className={`${classBase}-position`} scope="col">
                    #
                  </th>
                  <th scope="col">Column</th>
                  <th scope="col">Type</th>
                  <th scope="col">Editable</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ column, position }) => (
                  <tr key={column.name}>
                    <td className={`${classBase}-position`}>{position}</td>
                    <td>
                      <span className={`${classBase}-name`}>
                        <span className={`${classBase}-code`}>
                          {column.name}
                        </span>
                        {column.name === key ? (
                          <span className={`${classBase}-key`}>
                            <Icon name="key" />
                            key
                          </span>
                        ) : null}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`${classBase}-type`}
                        data-family={getTypeFamily(column)}
                      >
                        {column.serverDataType}
                      </span>
                    </td>
                    <td className={`${classBase}-editable`}>
                      {column.editable ? (
                        <Icon aria-label="Editable" name="tick" />
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 ? (
              <p className={`${classBase}-empty`}>No columns match</p>
            ) : null}
          </div>
        </div>
      ) : (
        <div className={`${classBase}-jsonView`}>
          <div className={`${classBase}-jsonBar`}>
            {`The schema as the server sent it · ${jsonLines.length} lines`}
          </div>
          <div
            aria-label="Table schema JSON"
            className={`${classBase}-json`}
            role="region"
            tabIndex={0}
          >
            {jsonLines.map((line, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              <div className={`${classBase}-jsonLine`} key={i}>
                <span aria-hidden className={`${classBase}-lineNumber`}>
                  {i + 1}
                </span>
                <code>
                  {tokenizeJsonLine(line).map((token, j) => (
                    <span
                      // biome-ignore lint/suspicious/noArrayIndexKey: tokens are positional
                      key={j}
                      data-token={token.type}
                    >
                      {token.text}
                    </span>
                  ))}
                </code>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
