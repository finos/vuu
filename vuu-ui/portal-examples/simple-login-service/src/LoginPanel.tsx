import {
  Button,
  FormField,
  FormFieldHelperText,
  FormFieldLabel,
  H2,
  Input,
  StackLayout,
  Text,
} from "@salt-ds/core";
import { VuuLogo } from "@vuu-ui/vuu-icons";
import { type ChangeEvent, type FormEvent, useState } from "react";

export interface LoginPanelProps {
  onLogin: (username: string, password: string) => Promise<unknown>;
}

export const LoginPanel = ({ onLogin }: LoginPanelProps) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();

  const handleSubmit = async (evt: FormEvent) => {
    evt.preventDefault();
    setError(undefined);
    try {
      await onLogin(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="vuuLogin">
      <div className="vuuLogin-branding">
        <VuuLogo />
        <Text className="vuuLogin-appName">Demo App</Text>
      </div>
      <form className="vuuLogin-form" onSubmit={handleSubmit}>
        <StackLayout gap={3}>
          <H2 className="vuuLogin-title">Welcome Back</H2>
          <FormField>
            <FormFieldLabel>Username</FormFieldLabel>
            <Input
              bordered
              inputProps={{
                autoComplete: "username",
                autoFocus: true,
                name: "username",
              }}
              onChange={(evt: ChangeEvent<HTMLInputElement>) =>
                setUsername(evt.target.value)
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
              onChange={(evt: ChangeEvent<HTMLInputElement>) =>
                setPassword(evt.target.value)
              }
              value={password}
            />
            {error ? <FormFieldHelperText>{error}</FormFieldHelperText> : null}
          </FormField>
          <Button
            appearance="solid"
            disabled={username.trim() === "" || password.trim() === ""}
            sentiment="accented"
            type="submit"
          >
            Login
          </Button>
        </StackLayout>
      </form>
    </div>
  );
};
