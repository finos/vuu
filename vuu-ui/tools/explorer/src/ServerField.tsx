import { Dropdown, FormField, FormFieldLabel, Option } from "@salt-ds/core";
import { type ExplorerServer, serverName } from "./config";

export interface ServerFieldProps {
  disabled?: boolean;
  onChange: (server: ExplorerServer) => void;
  server: ExplorerServer;
  servers: ExplorerServer[];
}

/** Chooses which of the Vuu servers to sign in to. */
export const ServerField = ({
  disabled,
  onChange,
  server,
  servers,
}: ServerFieldProps) => (
  <FormField disabled={disabled}>
    <FormFieldLabel>Vuu server</FormFieldLabel>
    <Dropdown<string>
      bordered
      onSelectionChange={(_evt, [id]) => {
        const chosen = servers.find((candidate) => candidate.id === id);
        if (chosen) onChange(chosen);
      }}
      selected={[server.id]}
      value={serverName(server)}
    >
      {servers.map((candidate) => (
        <Option key={candidate.id} value={candidate.id}>
          {serverName(candidate)}
        </Option>
      ))}
    </Dropdown>
  </FormField>
);
