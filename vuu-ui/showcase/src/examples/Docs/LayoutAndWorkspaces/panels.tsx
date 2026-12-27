import { Input, Text } from "@salt-ds/core";
import {
  type GridComponentSettingsCodec,
  type TypedComponentTemplate,
  useGridComponentSettingsUpdater,
} from "@vuu-ui/grid-layout";
import { createWorkspaceComponentRegistries } from "@vuu-ui/core/workspace";
import type { ReactNode } from "react";

import "./layout-examples.css";

/** Stands in for the content of a panel, such as a Table or a chart. */
export const Panel = ({ children }: { children: ReactNode }) => (
  <div className="docs-panel">{children}</div>
);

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

export const { renderers, settingsCodecs } = createWorkspaceComponentRegistries(
  [
    {
      type: "price",
      codec: priceCodec,
      render: ({ ric }, id) => <PricePanel id={id} ric={ric} />,
    },
  ],
);

export const priceTemplate: TypedComponentTemplate = {
  label: "Price",
  component: { type: "price", version: 1, settings: { ric: "VOD.L" } },
};
