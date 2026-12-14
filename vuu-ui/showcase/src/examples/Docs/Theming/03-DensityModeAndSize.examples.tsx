import {
  Button,
  type Density,
  type Mode,
  SaltProviderNext,
  Text,
  ToggleButton,
  ToggleButtonGroup,
} from "@salt-ds/core";
import { Table } from "@vuu-ui/vuu-table";
import { type SyntheticEvent, useState } from "react";
import { config, useInstruments } from "./sample-data";
import "./03-DensityModeAndSize.examples.css";

const densities: Density[] = ["high", "medium", "low", "touch"];
const modes: Mode[] = ["light", "dark"];

/**
 * Choose the density and mode of everything below the buttons.
 * @tags data-consumer
 */
export const DensityAndMode = () => {
  const [density, setDensity] = useState<Density>("high");
  const [mode, setMode] = useState<Mode>("light");
  const dataSource = useInstruments();

  return (
    <>
      <div className="docs-theming-row">
        <ToggleButtonGroup
          aria-label="Density"
          onChange={(e: SyntheticEvent<HTMLButtonElement>) =>
            setDensity(e.currentTarget.value as Density)
          }
          value={density}
        >
          {densities.map((name) => (
            <ToggleButton key={name} value={name}>
              {name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <ToggleButtonGroup
          aria-label="Mode"
          onChange={(e: SyntheticEvent<HTMLButtonElement>) =>
            setMode(e.currentTarget.value as Mode)
          }
          value={mode}
        >
          {modes.map((name) => (
            <ToggleButton key={name} value={name}>
              {name}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>
      <SaltProviderNext density={density} mode={mode}>
        <div className="docs-theming-panel">
          <div className="docs-theming-row">
            <Button appearance="solid" sentiment="accented">
              New order
            </Button>
            <Button>Cancel</Button>
          </div>
          <Table
            autoSelectFirstRow
            config={config}
            dataSource={dataSource}
            height={200}
          />
        </div>
      </SaltProviderNext>
    </>
  );
};

/**
 * A table that fills the space it is given. Drag the corner to resize it.
 * @tags data-consumer
 */
export const FillingTheSpace = () => {
  const dataSource = useInstruments();
  return (
    <div className="docs-resizable">
      <Text className="docs-resizable-heading" styleAs="h4">
        Instruments
      </Text>
      <div className="docs-resizable-body">
        <Table
          config={config}
          dataSource={dataSource}
          height="100%"
          width="100%"
        />
      </div>
    </div>
  );
};
