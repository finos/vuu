import {
  Button,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  Input,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { type FormEvent, type ReactNode, useState } from "react";

export interface LoginPanelProps {
  onLogin: (username: string, password: string) => Promise<void>;
  /** Shown above the username, e.g. a choice of Vuu server. */
  serverField?: ReactNode;
}

export const LoginPanel = ({ onLogin, serverField }: LoginPanelProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    setError(undefined);
    setPending(true);
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setPending(false);
    }
  };

  return (
    <form className="vuuExplorerLogin" onSubmit={handleSubmit}>
      <StackLayout gap={3}>
        <Text className="vuuExplorerLogin-title" styleAs="h1">
          Vuu Explorer
        </Text>
        {serverField}
        <FormField>
          <FormFieldLabel>Username</FormFieldLabel>
          <Input
            bordered
            inputProps={{ autoComplete: "username", name: "username" }}
            onChange={(evt) =>
              setUsername((evt.target as HTMLInputElement).value)
            }
            value={username}
          />
        </FormField>
        <FormField validationStatus={error ? "error" : undefined}>
          <FormFieldLabel>Password</FormFieldLabel>
          <Input
            bordered
            inputProps={{
              autoComplete: "current-password",
              name: "password",
              type: "password",
            }}
            onChange={(evt) =>
              setPassword((evt.target as HTMLInputElement).value)
            }
            value={password}
          />
          {error ? <FormFieldHelperText>{error}</FormFieldHelperText> : null}
        </FormField>
        <Button
          appearance="solid"
          disabled={pending || !username}
          sentiment="accented"
          type="submit"
        >
          Log in
        </Button>
      </StackLayout>
    </form>
  );
};
