import http from "node:http";
import https from "node:https";

/** The Keycloak realm and client Explorer signs in with, unless configured. */
export const DEFAULT_KEYCLOAK_REALM = "vuu";
export const DEFAULT_KEYCLOAK_CLIENT_ID = "vuu-portal";

/**
 * What Keycloak made of a sign-in request:
 * - `ok`: it would show its sign-in page, or redirect back.
 * - `redirect-uri-rejected`: the redirect uri isn't valid for the client.
 * - `client-not-found`, `realm-not-found`: no such client or realm.
 * - `rejected`: some other refusal, with its HTTP status.
 * - `unknown`: Keycloak couldn't be asked; the browser finds out instead.
 */
export type KeycloakCheckResult =
  | { status: "ok" }
  | { status: "redirect-uri-rejected" }
  | { status: "client-not-found" }
  | { status: "realm-not-found" }
  | { status: "rejected"; httpStatus: number }
  | { status: "unknown"; message: string };

export interface KeycloakCheckOptions {
  clientId?: string;
  insecure: boolean;
  keycloakUrl: string;
  realm?: string;
  redirectUri: string;
  /** How long to wait for Keycloak. Default 5s. */
  timeoutMs?: number;
}

const authorizationUrl = ({
  clientId = DEFAULT_KEYCLOAK_CLIENT_ID,
  keycloakUrl,
  realm = DEFAULT_KEYCLOAK_REALM,
  redirectUri,
}: KeycloakCheckOptions) => {
  const url = new URL(
    `${keycloakUrl.replace(/\/+$/, "")}/realms/${encodeURIComponent(realm)}/protocol/openid-connect/auth`,
  );
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid");
  return url;
};

const classify = (httpStatus: number, body: string): KeycloakCheckResult => {
  if (httpStatus < 400) {
    return { status: "ok" };
  }
  if (httpStatus === 404) {
    return { status: "realm-not-found" };
  }
  if (httpStatus === 400 && /redirect_uri/i.test(body)) {
    return { status: "redirect-uri-rejected" };
  }
  if (httpStatus === 400 && /client not found/i.test(body)) {
    return { status: "client-not-found" };
  }
  return { status: "rejected", httpStatus };
};

/**
 * Asks Keycloak, as the browser's sign-in would, whether it accepts the
 * client and redirect uri. Keycloak shows its own error page when it
 * doesn't, which the app could never explain once the browser is there.
 */
export const checkKeycloakClient = (
  options: KeycloakCheckOptions,
): Promise<KeycloakCheckResult> =>
  new Promise((resolve) => {
    const url = authorizationUrl(options);
    const client = url.protocol === "https:" ? https : http;
    const request = client.get(
      url,
      {
        rejectUnauthorized: !options.insecure,
        timeout: options.timeoutMs ?? 5000,
      },
      (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          // Keycloak's error message is near the top of its error page.
          if (body.length < 100_000) body += chunk;
        });
        response.on("end", () =>
          resolve(classify(response.statusCode ?? 0, body)),
        );
      },
    );
    request.on("timeout", () =>
      request.destroy(new Error(`no answer from ${url.origin}`)),
    );
    request.on("error", (error) =>
      resolve({ status: "unknown", message: error.message }),
    );
  });

/** Explains a result the browser's sign-in would fail on, for the log. */
export const describeKeycloakCheck = (
  result: KeycloakCheckResult,
  {
    clientId = DEFAULT_KEYCLOAK_CLIENT_ID,
    realm = DEFAULT_KEYCLOAK_REALM,
    redirectUri,
  }: Pick<KeycloakCheckOptions, "clientId" | "realm" | "redirectUri">,
) => {
  switch (result.status) {
    case "redirect-uri-rejected":
      return `Keycloak client ${clientId} (realm ${realm}) doesn't allow ${redirectUri} as a redirect uri`;
    case "client-not-found":
      return `Keycloak has no client ${clientId} in realm ${realm}`;
    case "realm-not-found":
      return `Keycloak has no realm ${realm}`;
    case "rejected":
      return `Keycloak rejected the sign-in request (${result.httpStatus})`;
    default:
      return undefined;
  }
};
