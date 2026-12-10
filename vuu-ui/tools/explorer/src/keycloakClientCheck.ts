/** Why Keycloak would refuse the app's sign-in request. */
export type KeycloakClientFailure =
  | "redirect-uri-rejected"
  | "web-origin-rejected"
  | "client-not-found"
  | "realm-not-found"
  | "rejected";

/**
 * Keycloak won't accept the app's sign-in request, found out before the
 * browser goes to Keycloak and is stuck on its error page.
 */
export class KeycloakClientError extends Error {
  override name = "KeycloakClientError";

  constructor(
    readonly failure: KeycloakClientFailure,
    readonly details: {
      clientId: string;
      httpStatus?: number;
      keycloakUrl: string;
      realm: string;
      redirectUri: string;
    },
  ) {
    super(`Keycloak refused the sign-in request: ${failure}`);
  }
}

const FAILURES = new Set<string>([
  "redirect-uri-rejected",
  "web-origin-rejected",
  "client-not-found",
  "realm-not-found",
  "rejected",
]);

const isFailure = (status: unknown): status is KeycloakClientFailure =>
  typeof status === "string" && FAILURES.has(status);

/**
 * Asks the vuu-explorer server whether Keycloak accepts sign-in to the Vuu
 * server `serverId` back to this page, and throws KeycloakClientError when
 * it doesn't. Carries on when there's no answer: an exported app has no
 * such server.
 */
export const checkKeycloakClient = async (
  serverId: string,
  details: {
    clientId: string;
    keycloakUrl: string;
    realm: string;
    redirectUri: string;
  },
) => {
  let result: unknown;
  try {
    const query = new URLSearchParams({
      redirect_uri: details.redirectUri,
      server: serverId,
    });
    const response = await fetch(`api/keycloak-check?${query}`, {
      cache: "no-store",
    });
    if (!response.ok) {
      return;
    }
    result = await response.json();
  } catch {
    return;
  }
  if (typeof result !== "object" || result === null || !("status" in result)) {
    return;
  }
  const { status } = result;
  if (isFailure(status)) {
    const httpStatus =
      "httpStatus" in result && typeof result.httpStatus === "number"
        ? result.httpStatus
        : undefined;
    throw new KeycloakClientError(status, { ...details, httpStatus });
  }
};
