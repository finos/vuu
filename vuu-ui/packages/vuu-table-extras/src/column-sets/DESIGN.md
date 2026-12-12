# Column set editing design

A column set is a named choice of columns, in order, for a table, together
with the fields shown as quick filters in its filter bar. `ColumnSetModel`
holds a table's sets and the set in view. `ColumnSetTabs` switches sets from
the table footer, and `ColumnSetPanel` edits them in a context panel beside
the table.

The mockups below show the flow. They are design mockups, not screenshots:
the showcase examples under `Table/Columns/ColumnSetPanel` show the
component itself in each state.

## Principles

- **Simple until a set is saved.** Many users never save a column set, so
  until they do the panel is just the column picker and a single save button.
- **Two ways to switch, kept in step.** Sets are switched from the tabs in the
  table footer or from the dropdown in the panel; each follows the other.
- **The buttons are the only edited cue.** Changing the columns or quick
  filters of the set in view enables **Save** and **Revert**. There is no
  edited badge, no marker on the footer tab and no restyling of grid columns.
- **One list layout.** Columns and quick filters both use `ItemPicker`: search
  at the top, sticky "in view" and "available" headings that stay visible,
  drag handle on the left, remove or add on the right.
- **Quick filters are optional per table.** Not every table uses them
  (`quickFilters` prop). Without them the panel has no tabs and sets carry
  columns only.

## The flow

### 1. No column set saved

The panel is the column picker (with the Quick filters tab, when the table
uses quick filters) and **Save as column set…**. There is no set bar and no
footer tabs.

![No column set saved](design/1-no-column-set.png)

### 2. Save as column set

A dialog asks for a name. Its helper text says what will be saved: the
columns and quick filters in view.

![Save as column set](design/2-save-as.png)

### 3. First column set saved

With one set, its name is shown as a plain label under "Column set", with
**New** and a ⋯ menu (Rename…, Duplicate, Delete…). The footer shows the
set's tab. The footer has no "+" tab: sets are created from the panel.

![First column set saved](design/3-first-set-saved.png)

### 4. Column set edited

Any change to the columns or quick filters edits the set in view and enables
**Save** and **Revert**. **Save as new…** keeps the change as another set and
leaves the original as it was.

![Column set edited](design/4-set-edited.png)

### 5. New column set

**New** shows every column with no quick filters and puts a required name
field ("New column set") where the set name was. **Cancel** replaces
**Revert** and goes back to what was in view; **Save** stays disabled until
the name is valid. No footer tab is selected meanwhile.

![New column set](design/5-new-set.png)

### 6. New column set saved

The new set gets a footer tab and becomes the set in view. With two or more
sets the name becomes a dropdown.

![New column set saved](design/6-new-set-saved.png)

### 7. Switching column set from the dropdown

The dropdown and the footer tabs switch the same set.

![Switching column set from the dropdown](design/7-switch-set.png)

## Quick filters

Quick filters have their own tab and their own order, independent of the
column order.

- A quick filter may name a field that is not a column in view. Such a field
  is tagged **filter only** in the list of quick filters in view.
- In the available list, a field that is not a column in view shows a
  crossed-out eye.
- **Only columns in view**, pinned below the lists and checked by default,
  limits the available list to the columns in view. Clear it to offer every
  field.

![Quick filters tab](design/quick-filters.png)

## Without quick filters

For a table that doesn't use quick filters, the panel is the column list
alone and column sets carry columns only.

![Table without quick filters](design/without-quick-filters.png)

## The grid with column sets

With the panel closed, the table's footer holds a tab per set and the filter
bar shows the set's quick filters. **Columns** opens the panel.

![Grid with column sets](design/grid-with-column-sets.png)

## Where the component differs from the mockups

The mockups show the decisions; these details were settled while building:

- The **filter only** tag is a Salt `Tag` in a quiet grey, not the outlined
  blue of the mockups.
- `ItemPicker` rows are the base size plus `--salt-spacing-100` (36px at
  medium density), and its search input is bordered.
- The mockups use a sample instruments table; the showcase examples use a
  46-column test bonds table.
