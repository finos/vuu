import { Spinner, Text } from "@salt-ds/core";
import { useData } from "@vuu-ui/core";
import type {
  GridComponentSettingsCodec,
  TypedComponentTemplate,
} from "@vuu-ui/grid-layout";
import type { TableSchema } from "@vuu-ui/vuu-data-types";
import type { VuuTable } from "@vuu-ui/vuu-protocol-types";
import {
  type DynamicFeatureDescriptor,
  importCSS,
  isVuuTables,
  type VuuConfig,
  wordify,
} from "@vuu-ui/vuu-utils";
import type { WorkspaceComponentRegistration } from "@vuu-ui/core/workspace";
import {
  Component,
  type ComponentType,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useState,
} from "react";
import { getDefaultColumnConfig } from "./columnMetaData";

const FEATURE_PANEL_TYPE = "feature";
const FEATURE_PANEL_VERSION = 1;

/**
 * A feature of config.json. The urls of its bundle and stylesheet are
 * relative to the page.
 */
export interface AppFeature
  extends Pick<
    DynamicFeatureDescriptor,
    "featureProps" | "leftNavLocation" | "name" | "title"
  > {
  css?: string;
  url: string;
}

/** The features of config.json. */
export const features = Object.values(
  ((await vuuConfig) as VuuConfig & { features: Record<string, AppFeature> })
    .features,
);

/** What is saved in a workspace to identify the content of a panel. */
export interface FeaturePanelSettings {
  readonly feature: string;
  /** The table to show, for a feature that shows any table. */
  readonly table?: VuuTable;
}

const isVuuTable = (value: unknown): value is VuuTable =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as VuuTable).module === "string" &&
  typeof (value as VuuTable).table === "string";

const isFeaturePanelSettings = (
  value: unknown,
): value is FeaturePanelSettings => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { feature, table } = value as FeaturePanelSettings;
  return (
    typeof feature === "string" && (table === undefined || isVuuTable(table))
  );
};

const featurePanelCodec: GridComponentSettingsCodec<FeaturePanelSettings> = {
  decode: (value) =>
    isFeaturePanelSettings(value)
      ? { ok: true, value }
      : {
          error: {
            code: "INVALID_FEATURE",
            message: "a feature panel requires the name of a feature",
            path: "$",
          },
          ok: false,
        },
  encode: ({ feature, table }) => ({
    ok: true,
    value: table
      ? { feature, table: { module: table.module, table: table.table } }
      : { feature },
  }),
  isSettings: isFeaturePanelSettings,
  version: FEATURE_PANEL_VERSION,
};

export const tableTitle = ({ module, table }: VuuTable) =>
  `${module} ${wordify(table)}`.trim();

/** Adds a panel showing a feature to a workspace. */
export const featurePanelTemplate = (
  { name, title }: AppFeature,
  table?: VuuTable,
): TypedComponentTemplate => ({
  component: {
    settings: table
      ? { feature: name, table: { module: table.module, table: table.table } }
      : { feature: name },
    type: FEATURE_PANEL_TYPE,
    version: FEATURE_PANEL_VERSION,
  },
  label: table ? tableTitle(table) : title,
});

interface FeatureProps {
  [tableSchema: string]: unknown;
  componentId: string;
  title: string;
}

const pageUrl = (url: string) => new URL(url, document.baseURI).href;

/**
 * Features are built separately and served alongside the app, so each is
 * loaded from its url with a native dynamic import, which bundlers must leave
 * alone.
 */
const importFeature = (
  url: string,
): Promise<{ default: ComponentType<FeatureProps> }> =>
  import(/* webpackIgnore: true */ /* @vite-ignore */ url);

const loadFeature = async ({ css, url }: AppFeature) => {
  const [{ default: Feature }, styleSheet] = await Promise.all([
    importFeature(pageUrl(url)),
    css ? importCSS(pageUrl(css)) : undefined,
  ]);
  if (styleSheet) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, styleSheet];
  }
  return { default: Feature };
};

/** Each feature is loaded the first time it is shown. */
const featureComponents = new Map(
  features.map((feature) => [feature.name, lazy(() => loadFeature(feature))]),
);

/** The tables a feature uses, and the props that take their schemas. */
const tablesByProp = (
  { featureProps }: AppFeature,
  table?: VuuTable,
): [string, VuuTable][] => {
  if (table) {
    return [["tableSchema", table]];
  }
  const vuuTables = featureProps?.vuuTables;
  return isVuuTables(vuuTables)
    ? vuuTables.map((vuuTable) => [`${vuuTable.table}Schema`, vuuTable])
    : [];
};

type SchemaProps = Record<string, TableSchema>;

/** The schemas are read from the server each time a panel mounts. */
const useSchemaProps = (feature: AppFeature, table?: VuuTable) => {
  const { getServerAPI } = useData();
  const [schemaProps, setSchemaProps] = useState<SchemaProps>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    const loadSchemas = async () => {
      const serverAPI = await getServerAPI();
      return Promise.all(
        tablesByProp(feature, table).map(async ([prop, vuuTable]) => [
          prop,
          await serverAPI.getTableSchema(vuuTable),
        ]),
      );
    };
    loadSchemas().then(
      (entries) => active && setSchemaProps(Object.fromEntries(entries)),
      (err) => active && setError(String(err)),
    );
    return () => {
      active = false;
    };
  }, [feature, getServerAPI, table]);

  return { error, schemaProps };
};

const PanelMessage = ({ children }: { children: ReactNode }) => (
  <div className="vuuApp-panelMessage">{children}</div>
);

interface FeatureErrorBoundaryProps {
  children: ReactNode;
  title: string;
}

/** Keeps an error in one feature from taking down the application. */
class FeatureErrorBoundary extends Component<
  FeatureErrorBoundaryProps,
  { error?: Error }
> {
  state: { error?: Error } = {};

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const { children, title } = this.props;
    const { error } = this.state;
    return error ? (
      <PanelMessage>
        <Text>
          {title} failed: {error.message}
        </Text>
      </PanelMessage>
    ) : (
      children
    );
  }
}

const FeaturePanel = ({
  componentId,
  feature,
  table,
}: {
  componentId: string;
  feature: AppFeature;
  table?: VuuTable;
}) => {
  const { error, schemaProps } = useSchemaProps(feature, table);
  const Feature = featureComponents.get(feature.name);
  const title = table ? tableTitle(table) : feature.title;
  const loading = (
    <PanelMessage>
      <Spinner aria-label={`Loading ${title}`} />
    </PanelMessage>
  );

  if (error) {
    return (
      <PanelMessage>
        <Text>{error}</Text>
      </PanelMessage>
    );
  }
  if (!Feature || !schemaProps) {
    return loading;
  }
  return (
    <FeatureErrorBoundary title={title}>
      <Suspense fallback={loading}>
        <Feature
          {...schemaProps}
          componentId={componentId}
          getDefaultColumnConfig={getDefaultColumnConfig}
          title={title}
        />
      </Suspense>
    </FeatureErrorBoundary>
  );
};

export const featurePanelRegistration: WorkspaceComponentRegistration<FeaturePanelSettings> =
  {
    codec: featurePanelCodec,
    render: ({ feature: name, table }, componentId) => {
      const feature = features.find((feature) => feature.name === name);
      return feature ? (
        <FeaturePanel
          componentId={componentId}
          feature={feature}
          table={table}
        />
      ) : (
        <PanelMessage>
          <Text>{name} is not available</Text>
        </PanelMessage>
      );
    },
    type: FEATURE_PANEL_TYPE,
  };
