# Column settings

Users of wide tables want to choose their own columns. There are four ways to let them, from the simplest up:

| Feature                  | What users can do                                                    | What you add                                |
| ------------------------ | -------------------------------------------------------------------- | ------------------------------------------- |
| **Column header menu**   | Sort, group, aggregate, pin, hide or remove a column.                | Nothing. It's on by default.                |
| **Column picker**        | Add, remove and reorder columns.                                     | `ColumnPicker`                              |
| **Settings panel**       | All that, plus labels, widths, formats, renderers and display options. | `TabbedTableConfigPanel`                  |
| **Column sets**          | Save named choices of columns, and switch between them.              | `ColumnSetPanel` and `ColumnSetSwitcher`    |

To choose what the header menu offers, see [Column header menus](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md#column-header-menus). The components for the rest are in `@vuu-ui/vuu-table-extras`. Each one works with `useTableConfig`.

## useTableConfig

When a user adds a column, two things must change: the Table's `config`, and the columns the data source subscribes to. `useTableConfig`, from `@vuu-ui/vuu-table`, looks after both.

Give it three things:

- **availableColumns**: every column the user can choose from, usually the columns of the table's schema.
- **config**: the configuration to start with.
- **dataSource**: the data source to keep in step.

It returns:

| Property                        | Pass it to                                                        |
| ------------------------------- | ----------------------------------------------------------------- |
| `tableConfig`                   | The Table's `config`.                                             |
| `onTableConfigChange`           | The Table's `onConfigChange`, so the panels follow changes made in the table. |
| `columnModel`                   | The column picker, settings panel or column sets.                 |
| `onTableDisplayAttributeChange` | The settings panel's `onDisplayAttributeChange`.                  |

Define `config` and `availableColumns` outside the component, or memoize them. The hook starts again if either changes.

## Column picker

`ColumnPicker` lists the columns in view, then those available. Users add and remove columns with the buttons, drag to reorder them, and search by name:

```tsx
const schema = getSchema("instrumentsExtended");

const initialConfig: TableConfig = {
  columns: [
    { name: "ric", serverDataType: "string" },
    { name: "description", serverDataType: "string", width: 160 },
    { name: "currency", serverDataType: "string" },
    { name: "price", serverDataType: "double" },
  ],
  rowSeparators: true,
};

const useInstruments = (config: TableConfig) => {
  const { VuuDataSource } = useData();
  return useMemo(
    () =>
      new VuuDataSource({
        columns: config.columns.map(toColumnName),
        table: schema.table,
      }),
    [VuuDataSource, config],
  );
};

export const WithColumnPicker = () => {
  const dataSource = useInstruments(initialConfig);
  const { columnModel, onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: schema.columns,
    config: initialConfig,
    dataSource,
  });

  return (
    <div className="docs-table-and-panel">
      <Table
        config={tableConfig}
        dataSource={dataSource}
        height={420}
        onConfigChange={onTableConfigChange}
        width={380}
      />
      <div className="docs-column-panel">
        <ColumnPicker columnModel={columnModel} />
      </div>
    </div>
  );
};
```

```css
.docs-table-and-panel {
  display: flex;
  gap: 16px;
  height: 480px;
}

.docs-column-panel {
  flex: 0 0 270px;
  position: relative;
}
```

Moving or removing a column in the table updates the picker too.

## Table and column settings

`TabbedTableConfigPanel` has three tabs:

- **Table settings**: default column width, the case of column labels, and row and column separators.
- **Table columns**: the column picker.
- **Column settings**: label, width, alignment, pinning, renderer and format of one column. Select a column on the **Table columns** tab to turn this tab on.

```tsx
export const WithSettingsPanel = () => {
  const dataSource = useInstruments(initialConfig);
  const {
    columnModel,
    onTableConfigChange,
    onTableDisplayAttributeChange,
    tableConfig,
  } = useTableConfig({
    availableColumns: schema.columns,
    config: initialConfig,
    dataSource,
  });

  return (
    <ModalProvider>
      <div className="docs-table-and-panel">
        <Table
          config={tableConfig}
          dataSource={dataSource}
          height={480}
          onConfigChange={onTableConfigChange}
          width={380}
        />
        <div className="docs-column-panel">
          <TabbedTableConfigPanel
            columnModel={columnModel}
            config={tableConfig}
            onDisplayAttributeChange={onTableDisplayAttributeChange}
            vuuTable={schema.table}
          />
        </div>
      </div>
    </ModalProvider>
  );
};
```

- `vuuTable` is required, even though its type says it's optional. The panel throws an error without it.
- The panel fills its container, which must have a size and `position: relative`.
- `ModalProvider`, from `@vuu-ui/vuu-ui-controls`, shows the dialogs the panel opens.
- Set `allowCreateCalculatedColumn` to let users add [calculated columns](https://finos.github.io/vuu/ui-docs/Docs/Table/CalculatedColumns.md).

For a panel with your own choice of tabs, use `TabbedConfigPanel`, with `TableSettingsPanel`, `ColumnPicker` or `ColumnSettingsPanel` inside it.

## Column sets

A column set is a named list of columns, such as "Pricing" or "Reference". `useColumnSetModel` holds the sets, and works on top of the column model:

```tsx
const columnSet = (name: string, ...columns: string[]) => ({
  name,
  columns,
  savedColumns: columns,
});

const defaultColumnSets: ColumnSetsState = {
  activeColumnSet: "Pricing",
  columnSets: [
    columnSet("Pricing", "ric", "description", "currency", "price"),
    columnSet("Reference", "ric", "isin", "exchange", "lotSize"),
  ],
};

const columnSetsConfig: TableConfig = {
  columns: getActiveColumnSetColumns(defaultColumnSets, schema.columns) ?? [],
  rowSeparators: true,
};

export const WithColumnSets = () => {
  const dataSource = useInstruments(columnSetsConfig);
  const [saved, setSaved] = useState(defaultColumnSets);
  const { columnModel, onTableConfigChange, tableConfig } = useTableConfig({
    availableColumns: schema.columns,
    config: columnSetsConfig,
    dataSource,
  });
  const columnSetModel = useColumnSetModel({
    columnModel,
    defaultColumnSets,
    onChange: setSaved,
  });

  return (
    <ModalProvider>
      <ColumnSetSwitcher columnSetModel={columnSetModel} />
      <div className="docs-table-and-panel">
        <Table
          config={tableConfig}
          dataSource={dataSource}
          height={480}
          onConfigChange={onTableConfigChange}
          width={380}
        />
        <div className="docs-column-panel">
          <ColumnSetPanel columnSetModel={columnSetModel} />
        </div>
      </div>
      <div aria-live="polite">
        {saved.columnSets
          .map(({ name, columns }) => `${name}: ${columns.length} columns`)
          .join(", ")}
      </div>
    </ModalProvider>
  );
};
```

- `ColumnSetPanel` edits the sets: add, rename, duplicate, delete, save and revert.
- `ColumnSetSwitcher` switches between sets from a toolbar. `ColumnSetTabs` does the same from the table's footer.
- `getActiveColumnSetColumns` gives you the columns of the set in view, for the Table's first `config`.

Each set has `columns`, as last edited, and `savedColumns`, as last saved. The difference is what **Revert** undoes.

A filter or sort stays in place when the user changes set, even if it uses a column that the new set doesn't show.

## Opening a panel from a button

In an app the panel usually opens from a button. These components are buttons that do it for you:

| Component                   | Opens                                              |
| --------------------------- | -------------------------------------------------- |
| `ColumnPickerAction`        | The column picker, or the column set panel if you pass a `columnSetModel`. |
| `TabbedTableSettingsAction` | The settings panel, on its first tab.              |
| `TableColumnsAction`        | The settings panel, on the **Table columns** tab.  |

They ask the nearest `ContextPanelProvider` to show the panel. You decide where it goes:

```tsx
import { ContextPanelProvider, type ShowContextPanel } from "@vuu-ui/core";
import {
  isValidElement,
  type ReactElement,
  type ReactNode,
  useCallback,
  useState,
} from "react";

const WithSidePanel = ({ children }: { children: ReactNode }) => {
  const [panel, setPanel] = useState<ReactElement | null>(null);
  const showPanel = useCallback<ShowContextPanel>((content) => {
    if (isValidElement(content)) {
      setPanel(content);
    }
  }, []);
  const hidePanel = useCallback(() => setPanel(null), []);

  return (
    <ContextPanelProvider
      hideContextPanel={hidePanel}
      showContextPanel={showPanel}
    >
      <div className="docs-table-and-panel">
        {children}
        {panel ? <div className="docs-column-panel">{panel}</div> : null}
      </div>
    </ContextPanelProvider>
  );
};
```

## Saving the user's choices

- **Column sets:** save the state passed to the `onChange` of `useColumnSetModel`. Pass it back as `defaultColumnSets`.
- **Columns added or removed with a panel:** pass `onTableConfigChange` to `useTableConfig`. It receives the new configuration. It isn't called for settings changed in the settings panel, or for reordering.
- **Changes made in the table itself:** handle the Table's `onConfigChange`, as in [Persisting configuration](https://finos.github.io/vuu/ui-docs/Docs/Table/GettingStarted.md#persisting-configuration). Call the handler from `useTableConfig` as well.

> **Known limitation.** `useTableConfig` follows columns moved and removed in the table, but not columns resized, pinned or hidden there. Those changes are lost the next time the user changes columns in a panel. Widths and pins set on the **Column settings** tab are kept.

## Next steps

- Offer your own renderers in the settings panel with [registration options](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#letting-users-choose-a-renderer).
- See every column property in the [API reference](https://finos.github.io/vuu/ui-docs/Docs/Table/ApiReference.md#columndescriptor).
- See more in the [Table examples](https://finos.github.io/vuu/ui-docs/Table.md), under **Columns**.
