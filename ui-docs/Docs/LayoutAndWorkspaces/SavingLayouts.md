# Saving layouts

A layout can be saved as JSON and restored later. The JSON is called the **layout document**. It holds the columns, rows, panels and tabs, and the settings of the component in each panel.

> If each user has their own saved screens, use [workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md). They do all this for you. Read on if you want to store a single layout yourself, or to learn how components are described, which workspaces need too.

Move or close a panel, or change a code, then reload this page. Your changes are still here:

```tsx
const defaultLayout: GridLayoutDocument = {
  kind: "grid-layout",
  version: 2,
  layout: {
    id: "prices",
    columns: ["1fr", "1fr"],
    rows: ["1fr"],
    items: [
      {
        id: "item-1",
        componentInstanceId: "price-1",
        title: "Vodafone",
        header: true,
        dropTarget: true,
        resizeable: "hv",
        column: { start: 1, span: 1 },
        row: { start: 1, span: 1 },
      },
      {
        id: "item-2",
        componentInstanceId: "price-2",
        title: "Barclays",
        header: true,
        dropTarget: true,
        resizeable: "hv",
        column: { start: 2, span: 1 },
        row: { start: 1, span: 1 },
      },
    ],
    placeholderIds: [],
    stacks: [],
  },
  components: [
    { id: "price-1", type: "price", version: 1, settings: { ric: "VOD.L" } },
    { id: "price-2", type: "price", version: 1, settings: { ric: "BARC.L" } },
  ],
};

const STORAGE_KEY = "docs-saved-layout";

const loadLayout = (): GridLayoutDocument => {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : defaultLayout;
};

const saveLayout = (layout: GridLayoutDocument) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));

export const SaveAndRestore = () => {
  const [layout, setLayout] = useState(loadLayout);
  const [error, setError] = useState("");
  const [resetCount, setResetCount] = useState(0);

  const reset = () => {
    localStorage.removeItem(STORAGE_KEY);
    setLayout(defaultLayout);
    setResetCount((count) => count + 1);
  };

  return (
    <>
      <div className="docs-toolbar">
        <Button onClick={reset}>Reset</Button>
        <Text aria-live="polite">{error}</Text>
      </div>
      <GridLayoutProvider
        componentRenderers={renderers}
        document={layout}
        key={resetCount}
        onDocumentChange={saveLayout}
        onDocumentError={({ message }) => setError(message)}
        settingsCodecs={settingsCodecs}
      >
        <GridLayout className="docs-layout" id={layout.layout.id} />
      </GridLayoutProvider>
    </>
  );
};
```

With a `document`, the `GridLayout` has no children and no `colsAndRows`. They come from the document. Its `id` must match `layout.id`.

`onDocumentChange` is called with the whole document after each change, but not while the user is still dragging. It isn't called when the layout first loads.

## Describe the components

JSON can't hold a React component. Instead, each one is saved as a **type**, such as `"price"`, and its **settings**. You register, for each type:

- a **codec**, which checks the settings, and turns them to and from JSON
- a **render** function, which turns the settings into a component

```tsx
export interface PriceSettings {
  ric: string;
}

const isPriceSettings = (value: unknown): value is PriceSettings =>
  typeof value === "object" &&
  value !== null &&
  "ric" in value &&
  typeof value.ric === "string";

const priceCodec: GridComponentSettingsCodec<PriceSettings> = {
  version: 1,
  isSettings: isPriceSettings,
  encode: (settings) => ({ ok: true, value: settings }),
  decode: (value) =>
    isPriceSettings(value)
      ? { ok: true, value }
      : {
          ok: false,
          error: {
            code: "INVALID_PRICE",
            message: "ric must be a string",
            path: "$.ric",
          },
        },
};

export const { renderers, settingsCodecs } = createWorkspaceComponentRegistries(
  [
    {
      type: "price",
      codec: priceCodec,
      render: ({ ric }, id) => <PricePanel id={id} ric={ric} />,
    },
  ],
);
```

`createWorkspaceComponentRegistries`, from `@vuu-ui/core/workspace`, creates both registries in one go. Create them once, outside your components.

The second argument of `render` is the id of the component. It stays the same when the layout is saved and restored.

If checking the settings isn't worth the code, use `jsonValueWorkspaceComponentCodec`, which accepts any JSON.

## Saving a component's own settings

A component can change its saved settings, such as the columns a user has chosen. Call `useGridComponentSettingsUpdater`, and pass the component's id and its new settings:

```tsx
const PricePanel = ({ id, ric }: { id: string; ric: string }) => {
  const updateSettings = useGridComponentSettingsUpdater();
  return (
    <Panel>
      <Text>Price of</Text>
      <Input
        bordered
        defaultValue={ric}
        inputProps={{
          "aria-label": "RIC",
          onChange: (e) => updateSettings(id, { ric: e.target.value }),
        }}
        style={{ width: 120 }}
      />
    </Panel>
  );
};
```

The document is saved again. The component gets the new settings the next time it's mounted:

- when the layout is loaded
- when its [tab](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Tabs.md) is selected again
- when it was closed, and [undo](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/UndoAndRedo.md) brings it back

Saving settings doesn't render the component again, so keep the current value in its state too.

Pass all the settings each time, as they replace the old ones.

## When settings change

Sooner or later you'll change what a component saves, and users will have old documents. Increase the codec's `version`, and add a migration from each old one:

```tsx
const priceCodec: GridComponentSettingsCodec<PriceSettings> = {
  version: 2,
  migrations: {
    // Version 1 saved { instrument }. Version 2 saves { ric }.
    1: (value) => ({
      ok: true,
      value: { ric: (value as { instrument: string }).instrument },
    }),
  },
  isSettings: isPriceSettings,
  encode: (settings) => ({ ok: true, value: settings }),
  decode,
};
```

Each migration moves the settings on by one version.

## When a document can't be loaded

The whole document is checked before any of it is shown. If something is wrong, such as a type that isn't registered, none of it loads. `onDocumentError` is called with:

- **code**: the kind of problem, such as `"COMPONENT_SETTINGS_ERROR"`
- **message**: what is wrong
- **path**: where it is in the document

Without `onDocumentError`, the error is thrown. Always handle it when documents come from storage. Tell the user, and offer the default layout.

### Best practices

- Save only what is needed to recreate the component. Don't save rows or other data.
- Keep a type registered for as long as saved documents may use it. Removing one stops those layouts from loading.
- If you save to a server, wait a moment after each change and save once. Resizing from the keyboard can make many changes.

## Next steps

- Let users keep several layouts with [workspaces](https://finos.github.io/vuu/ui-docs/Docs/LayoutAndWorkspaces/Workspaces.md).
- See the [persistence examples](https://finos.github.io/vuu/ui-docs/Layout.md), under **Grid layout**.
