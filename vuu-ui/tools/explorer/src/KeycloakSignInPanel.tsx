import { Button, Spinner, StackLayout, Text } from "@salt-ds/core";
import {
  IdentityProviderUnavailableError,
  VuuTokenExchangeError,
} from "@vuu-ui/core";
import { useCallback, useEffect, useState } from "react";

export interface KeycloakSignInPanelProps {
  onSignedIn: (username: string) => void;
  /** Signs in and connects, resolving to the Vuu user name. */
  signIn: () => Promise<string>;
}

const describeError = (error: unknown) => {
  if (error instanceof IdentityProviderUnavailableError) {
    return `Keycloak can't be reached at ${error.url}.`;
  }
  if (error instanceof VuuTokenExchangeError) {
    switch (error.failure) {
      case "authentication-rejected":
        return "The Vuu server did not accept your Keycloak sign-in.";
      case "authorization-denied":
        return "You are signed in to Keycloak, but not allowed to use this Vuu server.";
      case "service-unavailable":
        return "The Vuu server's sign-in service is unavailable.";
    }
  }
  return error instanceof Error ? error.message : String(error);
};

/**
 * Signs in through Keycloak as soon as it shows, then hands over the user
 * name. While Keycloak redirects, it says it is signing in; when sign-in
 * fails, it says why and offers to try again.
 */
export const KeycloakSignInPanel = ({
  onSignedIn,
  signIn,
}: KeycloakSignInPanelProps) => {
  const [error, setError] = useState<string>();

  const attempt = useCallback(() => {
    setError(undefined);
    signIn().then(onSignedIn, (err) => setError(describeError(err)));
  }, [onSignedIn, signIn]);

  useEffect(attempt, [attempt]);

  return (
    <div className="vuuExplorerLogin">
      <StackLayout gap={2}>
        <Text styleAs="h2">Vuu Explorer</Text>
        {error === undefined ? (
          <StackLayout align="center" direction="row" gap={1}>
            <Spinner aria-label="Signing in" size="small" />
            <Text>Signing in with Keycloak…</Text>
          </StackLayout>
        ) : (
          <>
            <div role="alert">
              <Text styleAs="h4">Sign-in failed</Text>
              <Text>{error}</Text>
            </div>
            <Button appearance="solid" onClick={attempt} sentiment="accented">
              Try again
            </Button>
          </>
        )}
      </StackLayout>
    </div>
  );
};
