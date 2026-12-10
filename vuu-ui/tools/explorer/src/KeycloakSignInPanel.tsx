import { Button, Spinner, StackLayout, Text } from "@salt-ds/core";
import {
  IdentityProviderUnavailableError,
  VuuTokenExchangeError,
} from "@vuu-ui/core";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { KeycloakClientError } from "./keycloakClientCheck";

export interface KeycloakSignInPanelProps {
  /**
   * Sign in as soon as the panel shows. Otherwise it waits for Sign in with
   * Keycloak to be pressed. Default true.
   */
  autoStart?: boolean;
  onSignedIn: (username: string) => void;
  /** Shown below the heading, e.g. a choice of Vuu server. */
  serverField?: ReactNode;
  /** Signs in and connects, resolving to the Vuu user name. */
  signIn: () => Promise<string>;
}

const describeClientError = ({ details, failure }: KeycloakClientError) => {
  const { clientId, httpStatus, authUrl, realm, redirectUri } = details;
  switch (failure) {
    case "redirect-uri-rejected": {
      const { origin } = new URL(redirectUri);
      return `Keycloak won't send you back to ${redirectUri}: it isn't a valid redirect URI of client ${clientId} in realm ${realm}. Ask your Keycloak administrator to add ${origin}/* as a valid redirect URI and ${origin} as a web origin on that client, or start Explorer on a port the client already allows.`;
    }
    case "web-origin-rejected": {
      const { origin } = new URL(redirectUri);
      return `Keycloak won't let this page collect your sign-in: ${origin} isn't a web origin of client ${clientId} in realm ${realm}, so the browser blocks the token Keycloak sends. Ask your Keycloak administrator to add ${origin} as a web origin on that client.`;
    }
    case "client-not-found":
      return `Keycloak at ${authUrl} has no client ${clientId} in realm ${realm}. Check Explorer's authClientId setting.`;
    case "realm-not-found":
      return `Keycloak at ${authUrl} has no realm ${realm}. Check Explorer's authRealm and authUrl settings.`;
    default:
      return `Keycloak at ${authUrl} refused the sign-in request${httpStatus ? ` (${httpStatus})` : ""}.`;
  }
};

const describeError = (error: unknown) => {
  if (error instanceof KeycloakClientError) {
    return describeClientError(error);
  }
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

type SignInState = "idle" | "signing-in" | { error: string };

/**
 * Signs in through Keycloak, as soon as it shows or when Sign in with
 * Keycloak is pressed, then hands over the user name. While Keycloak
 * redirects, it says it is signing in; when sign-in fails, it says why and
 * offers to try again.
 */
export const KeycloakSignInPanel = ({
  autoStart = true,
  onSignedIn,
  serverField,
  signIn,
}: KeycloakSignInPanelProps) => {
  const [state, setState] = useState<SignInState>(
    autoStart ? "signing-in" : "idle",
  );

  const attempt = useCallback(() => {
    setState("signing-in");
    signIn().then(onSignedIn, (err) => setState({ error: describeError(err) }));
  }, [onSignedIn, signIn]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only on first show
  useEffect(() => {
    if (autoStart) attempt();
  }, []);

  const error = typeof state === "object" ? state.error : undefined;

  return (
    <div className="vuuExplorerLogin">
      <StackLayout gap={3}>
        <Text className="vuuExplorerLogin-title" styleAs="h1">
          Vuu Explorer
        </Text>
        {serverField}
        {state === "idle" ? (
          <Button appearance="solid" onClick={attempt} sentiment="accented">
            Sign in with Keycloak
          </Button>
        ) : error === undefined ? (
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
