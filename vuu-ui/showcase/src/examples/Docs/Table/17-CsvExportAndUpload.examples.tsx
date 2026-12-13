import { Button, FlowLayout } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import { getSchema } from "@vuu-ui/vuu-data-test";
import { Table } from "@vuu-ui/vuu-table";
import {
  CsvUpload,
  type CsvUploadImportedResult,
  useCsvExport,
} from "@vuu-ui/vuu-table-extras";
import type { TableConfig } from "@vuu-ui/vuu-table-types";
import { toColumnName } from "@vuu-ui/vuu-utils";
import { useCallback, useMemo, useState } from "react";

const { columns, table } = getSchema("instruments");

const config: TableConfig = {
  columns: [
    { name: "ric", label: "RIC", serverDataType: "string" },
    {
      name: "description",
      label: "Description",
      serverDataType: "string",
      width: 180,
    },
    { name: "currency", label: "Currency", serverDataType: "string" },
    { name: "lotSize", label: "Lot size", serverDataType: "int" },
  ],
  rowSeparators: true,
};

const useInstruments = () => {
  const { VuuDataSource } = useData();
  return useMemo(
    () => new VuuDataSource({ columns: columns.map(toColumnName), table }),
    [VuuDataSource],
  );
};

export const Export = () => {
  const dataSource = useInstruments();
  const { error, exportCsv, isExporting } = useCsvExport({
    dataSource,
    tableConfig: config,
  });

  return (
    <>
      <FlowLayout gap={1}>
        <Button
          disabled={isExporting}
          onClick={() =>
            exportCsv({ filename: "instruments.csv", maxRows: 50_000 })
          }
        >
          Export all
        </Button>
        <Button
          disabled={isExporting}
          onClick={() =>
            exportCsv({ copyOption: "Selected", filename: "selected.csv" })
          }
        >
          Export selected
        </Button>
      </FlowLayout>
      <Table
        config={config}
        dataSource={dataSource}
        height={280}
        selectionModel="checkbox"
        width={560}
      />
      <div aria-live="polite">{error?.message}</div>
    </>
  );
};

export const Upload = () => {
  const dataSource = useInstruments();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const { exportTemplate } = useCsvExport({ dataSource, tableConfig: config });

  const handleImported = useCallback(
    ({ tableData }: CsvUploadImportedResult) =>
      setMessage(`Imported ${tableData.rows.length} rows`),
    [],
  );

  return (
    <>
      <FlowLayout gap={1}>
        <Button
          onClick={() => exportTemplate({ filename: "instruments-template.csv" })}
        >
          Download template
        </Button>
        <Button onClick={() => setOpen(true)}>Upload CSV</Button>
      </FlowLayout>
      <Table
        config={config}
        dataSource={dataSource}
        height={280}
        width={560}
      />
      <div aria-live="polite">{message}</div>
      <CsvUpload
        dataSource={dataSource}
        dialogTitle="Upload instruments"
        headerMapping={{
          RIC: "ric",
          Description: "description",
          Currency: "currency",
          "Lot size": "lotSize",
        }}
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
        onImported={handleImported}
        open={open}
      />
    </>
  );
};
