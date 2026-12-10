import http from "node:http";
import https from "node:https";

/** The Keycloak realm and client Explorer signs in with, unless configured. */
export const DEFAULT_KEYCLOAK_REALM = "vuu";
export const DEFAULT_KEYCLOAK_CLIENT_ID = "vuu-portal";

/**
 * What Keycloak made of a sign-in request:
 * - `ok`: it would show its sign-in page, then let the page fetch the token.
 * - `redirect-uri-rejected`: the redirect uri isn't valid for the client.
 * - `web-origin-rejected`: the redirect is allowed, but the page's origin
 *   isn't a web origin of the client, so the browser blocks the token.
 * - `client-not-found`, `realm-not-found`: no such client or realm.
 * - `rejected`: some other refusal, with its HTTP status.
 * - `unknown`: Keycloak couldn't be asked; the browser finds out instead.
 */
export type KeycloakCheckResult =
  | { status: "ok" }
  | { status: "redirect-uri-rejected" }
  | { status: "web-origin-rejected" }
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

interface KeycloakResponse {
  body: string;
  headers: http.IncomingHttpHeaders;
  status: number;
}

const endpoint = (
  { keycloakUrl, realm = DEFAULT_KEYCLOAK_REALM }: KeycloakCheckOptions,
  name: "auth" | "token",
) =>
  new URL(
    `${keycloakUrl.replace(/\/+$/, "")}/realms/${encodeURIComponent(realm)}/protocol/openid-connect/${name}`,
  );

const send = (
  url: URL,
  options: KeycloakCheckOptions,
  { body, headers = {} }: { body?: string; headers?: http.OutgoingHttpHeaders },
) =>
  new Promise<KeycloakResponse>((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.request(
      url,
      {
        headers,
        method: body === undefined ? "GET" : "POST",
        rejectUnauthorized: !options.insecure,
        timeout: options.timeoutMs ?? 5000,
      },
      (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          // Keycloak's error message is near the top of its error page.
          if (text.length < 100_000) text += chunk;
        });
        response.on("end", () =>
          resolve({
            body: text,
            headers: response.headers,
            status: response.statusCode ?? 0,
          }),
        );
      },
    );
    request.on("timeout", () =>
      request.destroy(new Error(`no answer from ${url.origin}`)),
    );
    request.on("error", reject);
    request.end(body);
  });

/** The sign-in page request, as the browser makes it. */
const checkAuthorization = async (
  options: KeycloakCheckOptions,
): Promise<KeycloakCheckResult> => {
  const url = endpoint(options, "auth");
  url.searchParams.set(
    "client_id",
    options.clientId ?? DEFAULT_KEYCLOAK_CLIENT_ID,
  );
  url.searchParams.set("redirect_uri", options.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid");
  const { body, status } = await send(url, options, {});
  if (status < 400) {
    return { status: "ok" };
  }
  if (status === 404) {
    return { status: "realm-not-found" };
  }
  if (status === 400 && /redirect_uri/i.test(body)) {
    return { status: "redirect-uri-rejected" };
  }
  if (status === 400 && /client not found/i.test(body)) {
    return { status: "client-not-found" };
  }
  return { status: "rejected", httpStatus: status };
};

/**
 * The token request the page makes once Keycloak sends it back, from the
 * page's origin. The code is made up, so Keycloak refuses it, but it still
 * answers with the CORS header the browser needs, if the origin is allowed.
 */
const checkWebOrigin = async (
  options: KeycloakCheckOptions,
): Promise<KeycloakCheckResult> => {
  const origin = new URL(options.redirectUri).origin;
  const { headers } = await send(endpoint(options, "token"), options, {
    body: new URLSearchParams({
      client_id: options.clientId ?? DEFAULT_KEYCLOAK_CLIENT_ID,
      code: "vuu-explorer-check",
      grant_type: "authorization_code",
      redirect_uri: options.redirectUri,
    }).toString(),
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      origin,
    },
  });
  const allowed = headers["access-control-allow-origin"];
  return allowed === origin || allowed === "*"
    ? { status: "ok" }
    : { status: "web-origin-rejected" };
};

/**
 * Asks Keycloak, as the browser's sign-in would, whether it accepts the
 * client and redirect uri, and then lets the page fetch the token from its
 * origin. Keycloak shows its own error page when it refuses the redirect,
 * and a blocked token request reads as "Failed to fetch": the app can't
 * explain either once it gets there.
 */
export const checkKeycloakClient = async (
  options: KeycloakCheckOptions,
): Promise<KeycloakCheckResult> => {
  try {
    const result = await checkAuthorization(options);
    return result.status === "ok" ? await checkWebOrigin(options) : result;
  } catch (error) {
    return { status: "unknown", message: (error as Error).message };
  }
};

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
    case "web-origin-rejected":
      return `Keycloak client ${clientId} (realm ${realm}) doesn't allow ${new URL(redirectUri).origin} as a web origin`;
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
