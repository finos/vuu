# Context menus

A context menu opens when the user right-clicks a cell. The Table handles the click and the menu. You say which items to show and what they do.

Wrap the Table in a `ContextMenuProvider`, from `@vuu-ui/vuu-context-menu`, with two functions:

- **menuBuilder** returns the items for the cell that was clicked.
- **menuActionHandler** does the work when the user picks one.

```tsx
const buildMenu: MenuBuilder<TableMenuLocation, TableContextMenuOptions> = (
  _location,
  options,
) => {
  const { column, dataRow } = options;
  const { name, label = name } = column;
  return [
    { id: "copy-value", label: `Copy ${label}`, options },
    {
      label: "Sort",
      children: [
        { id: "sort-asc", label: "Ascending", options },
        { id: "sort-desc", label: "Descending", options },
      ],
    },
    {
      dividerBefore: true,
      disabled: dataRow.sector !== "Technology",
      id: "open-research",
      label: "Open tech research",
      options,
    },
  ];
};

const useStockMenu = (
  dataSource: DataSource,
  onAction: (message: string) => void,
): TableContextMenuDef =>
  useMemo(() => {
    const menuActionHandler: MenuActionHandler = (menuItemId, options) => {
      const { column, dataRow } = options as TableContextMenuOptions;
      switch (menuItemId) {
        case "copy-value":
          navigator.clipboard.writeText(`${dataRow[column.name]}`);
          onAction(`Copied ${dataRow[column.name]}`);
          return true;
        case "sort-asc":
        case "sort-desc":
          dataSource.sort = {
            sortDefs: [
              {
                column: column.name,
                sortType: menuItemId === "sort-asc" ? "A" : "D",
              },
            ],
          };
          onAction(`Sorted by ${column.label}`);
          return true;
        case "open-research":
          onAction(`Research for ${dataRow.name}`);
          return true;
        default:
          return false;
      }
    };
    return { menuActionHandler, menuBuilder: buildMenu };
  }, [dataSource, onAction]);

export const TableContextMenu = () => {
  const dataSource = useStockDataSource();
  const [message, setMessage] = useState("Right-click a cell");
  const menuProps = useStockMenu(dataSource, setMessage);

  return (
    <ContextMenuProvider {...menuProps}>
      <Table config={config} dataSource={dataSource} height={300} width={620} />
      <div aria-live="polite">{message}</div>
    </ContextMenuProvider>
  );
};
```

## Building the menu

The Table calls `menuBuilder` each time a menu opens, so the items can depend on the cell. The second argument describes it:

| Property       | What it holds                                                                       |
| -------------- | ----------------------------------------------------------------------------------- |
| `column`       | The column that was clicked.                                                        |
| `dataRow`      | The [row](https://finos.github.io/vuu/ui-docs/Docs/Table/Rows.md#the-row-object) that was clicked.                           |
| `selectedRows` | The selected rows that are loaded in the browser.                                   |
| `columns`      | All the columns of the Table.                                                       |
| `viewport`     | The id of the data source's viewport.                                               |

The first argument is the location. The Table always passes `"grid"`. Column headers don't open a context menu: they have their own [menu button](https://finos.github.io/vuu/ui-docs/Docs/Table/Columns.md#column-header-menus).

An item has an `id` and a `label`. These are optional:

| Property        | Effect                                                                   |
| --------------- | ------------------------------------------------------------------------ |
| `options`       | Passed to `menuActionHandler` with the id. Usually the `options` you were given. |
| `disabled`      | Shows the item, but the user can't pick it.                              |
| `dividerBefore` | Draws a line above the item.                                             |
| `icon`          | The name of a Vuu icon.                                                  |
| `children`      | Makes the item a sub-menu. It then needs no `id`.                        |

Return an empty array to show no menu.

## Handling the choice

`menuActionHandler` receives the item's `id` and its `options`. Return `true` if you handled it, and `false` if not, so that another handler can try.

Don't forget to put `options` on each item. Without it, the handler knows which item was picked but not which cell it was for.

### Best practices

- Disable an item that doesn't apply to this row, rather than leaving it out. The menu then stays the same shape, and users learn where things are.
- When the data can be grouped, check `dataRow.isLeaf` before you offer actions on a single row. A group row has no values of its own except its aggregates.
- Don't rely on `selectedRows` to act on every selected row, because rows out of view may be missing. For that, use an action on the server, which knows the whole selection.

## Combining menus

Providers can be nested. The menu shows the items from every provider, outermost first. When the user picks one, the innermost handler is tried first, then each one out until a handler returns `true`. So an app can offer some items for every table, and a screen can add its own.

Two hooks return a `menuBuilder` and `menuActionHandler` ready to pass to a provider:

| Hook                                            | Offers                                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `useFilterContextMenu`, from `@vuu-ui/vuu-filters` | Filtering by the value in the cell. See [Filtering from a Cell](https://finos.github.io/vuu/ui-docs/Docs/Filtering/ContextMenu.md). |
| `useVuuMenuActions`, from `@vuu-ui/vuu-table-extras` | The menu items defined on the server. See [Context menus from the server](https://finos.github.io/vuu/ui-docs/Docs/VuuConcepts/RPCAndMenus.md).    |

For example, to offer both:

```tsx
const filterMenu = useFilterContextMenu({ filterColumns: "*" });
const serverMenu = useVuuMenuActions({ dataSource });

<ContextMenuProvider {...filterMenu}>
  <ContextMenuProvider {...serverMenu}>
    <Table config={config} dataSource={dataSource} />
  </ContextMenuProvider>
</ContextMenuProvider>;
```

## Without a provider

With no `ContextMenuProvider`, right-clicking a cell shows nothing. The browser's own menu doesn't open either, and the console shows a warning.

## Next steps

- [Add a context menu to other components](https://finos.github.io/vuu/ui-docs/Docs/MenusAndNotifications/ContextMenus.md).
- Put common actions in view with a [button in the row](https://finos.github.io/vuu/ui-docs/Docs/Table/CellRenderers.md#row-actions).
- See more in the [Menus and notifications examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).
