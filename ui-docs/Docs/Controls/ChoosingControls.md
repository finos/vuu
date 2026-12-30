# Choosing a control

Vuu's components are built on the [Salt design system](https://www.saltdesignsystem.com), and an app uses both. Start with Salt. Use a Vuu control when it does something Salt doesn't.

## When Salt is enough

Use Salt for buttons, checkboxes, radio buttons, switches, dropdowns, form fields, dialogs, tooltips, tags and text. Vuu has no version of these, and its theme [already styles them](https://finos.github.io/vuu/ui-docs/Docs/GettingStarted/Theming.md).

Put Vuu inputs inside a Salt `FormField`, like any Salt input. It gives them their label:

```tsx
<FormField>
  <FormFieldLabel>Quantity</FormFieldLabel>
  <VuuInput bordered onCommit={handleCommit} />
</FormField>
```

## What Vuu adds

| Vuu control                        | What it does that Salt doesn't                                                | Chapter                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `VuuInput`                         | Tells you when the user has finished, with a typed value.                     | [Inputs](https://finos.github.io/vuu/ui-docs/Docs/Controls/Inputs.md)                                                  |
| `VuuTypeaheadInput`                | Suggests values from a column on the server.                                  | [Inputs](https://finos.github.io/vuu/ui-docs/Docs/Controls/Inputs.md#suggesting-values)                                |
| `VuuDatePicker`, `TimeInput`       | Work with the timestamps and times that Vuu uses.                             | [Inputs](https://finos.github.io/vuu/ui-docs/Docs/Controls/Inputs.md#dates-and-times)                                  |
| `ItemPicker`                       | Chooses some items from many, and puts them in order.                         | [Pickers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Pickers.md)                                                |
| `TablePicker`, `TableSearch`       | Pick a row from a table of any size.                                          | [Pickers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Pickers.md#picking-a-row-from-a-table)                     |
| `SplitPane`                        | Lets the user resize two panes.                                               | [Containers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Containers.md)                                          |
| `Toolbar`, `OverflowContainer`     | Move items into a menu when they don't fit.                                   | [Containers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Containers.md#toolbar)                                  |
| `MeasuredContainer`                | Tells its content how big it is.                                              | [Containers](https://finos.github.io/vuu/ui-docs/Docs/Controls/Containers.md#measuring-the-space)                      |
| `SortableList`                     | A Salt `ListBox` whose items can be dragged.                                  | [Lists and labels](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md)                                |
| `EditableLabel`                    | Text that becomes an input.                                                   | [Lists and labels](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md#renaming-in-place)              |
| `HoverOverlay`                     | An overlay that can hold buttons and other controls.                          | [Lists and labels](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md#details-in-an-overlay)          |
| `Icon`, `IconButton`               | Draw the icons of the Vuu theme.                                              | [Lists and labels](https://finos.github.io/vuu/ui-docs/Docs/Controls/ListsAndLabels.md#small-controls)                 |

The package also has menus and prompts, such as `PopupMenu`, `SplitButton` and `Prompt`. See the [Menus and notifications examples](https://finos.github.io/vuu/ui-docs/MenusAndNotifications.md).

## Controls in other packages

Some controls belong to one part of Vuu, and live there:

- **Filters**: filter inputs and the filter bar are in `@vuu-ui/vuu-filters`. See [Filter components](https://finos.github.io/vuu/ui-docs/Docs/Filtering/FilterComponents.md).
- **Columns of a table**: `ColumnPicker`, in `@vuu-ui/vuu-table-extras`, adds, removes and orders them. See [Column settings](https://finos.github.io/vuu/ui-docs/Docs/Table/ColumnSettings.md).
- **Editing cells and forms**: see [Editable tables](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditableTables.md) and [Edit forms](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/EditForms.md).

### Best practices

- Use a Salt component over plain HTML, and a Vuu control over building your own.
- Use `Icon` for icons, rather than the icons that come with Salt, so that they all match.
- Change how controls look with the [theme](https://finos.github.io/vuu/ui-docs/Docs/Theming/SaltAndTheVuuTheme.md#using-your-own-colours), so that the ones from Salt and Vuu change together.

## Next steps

- [Add an input](https://finos.github.io/vuu/ui-docs/Docs/Controls/Inputs.md).
- [Let the user pick something](https://finos.github.io/vuu/ui-docs/Docs/Controls/Pickers.md).
