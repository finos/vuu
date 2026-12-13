import { Button, SaltProviderNext, Switch, Text } from "@salt-ds/core";
import { Table } from "@vuu-ui/vuu-table";
import { useState } from "react";
import { config, useInstruments } from "./sample-data";
import "./01-SaltAndTheVuuTheme.examples.css";

/** A card styled with Salt tokens only. */
export const StyledWithTokens = () => (
  <div className="docs-positionCard">
    <Text styleAs="h4">BP.L</Text>
    <span className="docs-positionCard-account">Account 1042</span>
    <span className="docs-positionCard-change">+1.8% today</span>
  </div>
);

const Trading = () => {
  const [live, setLive] = useState(true);
  const dataSource = useInstruments();
  return (
    <div className="docs-theming-panel">
      <div className="docs-theming-row">
        <Button appearance="solid" sentiment="accented">
          New order
        </Button>
        <Switch
          checked={live}
          label="Live"
          onChange={(e) => setLive(e.target.checked)}
        />
      </div>
      <Table
        autoSelectFirstRow
        config={config}
        dataSource={dataSource}
        height={160}
      />
    </div>
  );
};

/**
 * The same screen in the Vuu theme, and in a brand's own accent colours.
 * @tags data-consumer
 */
export const BrandColours = () => (
  <div className="docs-theming-columns">
    <Trading />
    <SaltProviderNext theme="vuu-theme docs-brand">
      <Trading />
    </SaltProviderNext>
  </div>
);
