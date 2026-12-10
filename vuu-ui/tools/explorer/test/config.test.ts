// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  appAuthConfig,
  ConfigError,
  DEFAULT_CONFIG,
  DEFAULT_SERVER,
  configFromEnv,
  configFromFile,
  resolveConfig,
} from "../cli/config.ts";

describe("resolveConfig", () => {
  it("uses the defaults when nothing is set", () => {
    expect(resolveConfig()).toEqual(DEFAULT_CONFIG);
  });

  it("takes flags over environment over file", () => {
    const flags = { port: 1 };
    const env = { port: 2, host: "0.0.0.0" };
    const file = {
      port: 3,
      host: "example",
      authUrl: "http://vuu:8080/api/authn",
    };
    expect(resolveConfig(flags, env, file)).toEqual({
      ...DEFAULT_CONFIG,
      host: "0.0.0.0",
      port: 1,
      servers: [{ ...DEFAULT_SERVER, authUrl: "http://vuu:8080/api/authn" }],
    });
  });

  it("uses the file's Vuu servers, in order, over the defaults", () => {
    const file = {
      port: 3,
      servers: [
        { label: "One", websocketUrl: "wss://one/websocket" },
        { authUrl: "https://two/api/authn", label: "Two" },
      ],
    };
    expect(resolveConfig({}, {}, file)).toEqual({
      ...DEFAULT_CONFIG,
      port: 3,
      servers: [
        {
          ...DEFAULT_SERVER,
          label: "One",
          websocketUrl: "wss://one/websocket",
        },
        { ...DEFAULT_SERVER, authUrl: "https://two/api/authn", label: "Two" },
      ],
    });
  });

  it("lets Vuu server options replace the file's servers with one", () => {
    const file = { servers: [{ label: "One" }, { label: "Two" }] };
    expect(
      resolveConfig({ websocketUrl: "wss://flag/websocket" }, {}, file).servers,
    ).toEqual([{ ...DEFAULT_SERVER, websocketUrl: "wss://flag/websocket" }]);
  });

  it("names the file's server whose settings are wrong", () => {
    expect(() =>
      resolveConfig({}, {}, { servers: [{}, { auth: "keycloak" }] }),
    ).toThrow("vuu-servers[1]: keycloak auth needs keycloakUrl");
  });

  it("rejects urls with the wrong protocol", () => {
    expect(() =>
      resolveConfig({ websocketUrl: "https://vuu/websocket" }),
    ).toThrow("websocketUrl must use the ws or wss protocol");
    expect(() => resolveConfig({ authUrl: "vuu/api/authn" })).toThrow(
      'authUrl is not a url: "vuu/api/authn"',
    );
  });

  it("needs cert and key together", () => {
    expect(() => resolveConfig({ cert: "cert.pem" })).toThrow(
      "cert and key must be given together",
    );
  });
});

describe("keycloak auth", () => {
  it("is vuu-login unless set", () => {
    expect(resolveConfig().servers[0].auth).toBe("vuu-login");
  });

  it("needs a Keycloak url, http or https", () => {
    expect(() => resolveConfig({ auth: "keycloak" })).toThrow(
      "keycloak auth needs keycloakUrl",
    );
    expect(() =>
      resolveConfig({ auth: "keycloak", keycloakUrl: "wss://keycloak" }),
    ).toThrow("keycloakUrl must use the http or https protocol");
  });

  it("takes each Keycloak setting from flags over environment over file", () => {
    const flags = { keycloakRealm: "flags-realm" };
    const env = { keycloakClientId: "env-client", keycloakRealm: "env-realm" };
    const file = {
      auth: "keycloak" as const,
      keycloakClientId: "file-client",
      keycloakUrl: "https://keycloak:8443",
    };
    expect(resolveConfig(flags, env, file).servers).toEqual([
      {
        ...DEFAULT_SERVER,
        auth: "keycloak",
        keycloakClientId: "env-client",
        keycloakRealm: "flags-realm",
        keycloakUrl: "https://keycloak:8443",
      },
    ]);
  });

  it("reads the Keycloak settings from the environment", () => {
    expect(
      configFromEnv({
        VUU_EXPLORER_AUTH: "keycloak",
        VUU_KEYCLOAK_CLIENT_ID: "explorer",
        VUU_KEYCLOAK_REALM: "trading",
        VUU_KEYCLOAK_URL: "https://keycloak:8443",
      }),
    ).toEqual({
      auth: "keycloak",
      keycloakClientId: "explorer",
      keycloakRealm: "trading",
      keycloakUrl: "https://keycloak:8443",
    });
  });

  it("rejects an unknown auth mode", () => {
    expect(() => configFromEnv({ VUU_EXPLORER_AUTH: "oauth" })).toThrow(
      'VUU_EXPLORER_AUTH: auth must be vuu-login or keycloak, not "oauth"',
    );
    expect(() =>
      configFromFile({ "vuu-servers": [{ auth: 1 }] }, "/x/config.json"),
    ).toThrow(
      "/x/config.json: vuu-servers[0]: auth must be vuu-login or keycloak, not 1",
    );
  });

  it("gives the app Keycloak settings only for keycloak auth", () => {
    expect(
      appAuthConfig({ auth: "vuu-login", keycloakUrl: "https://keycloak" }),
    ).toEqual({ auth: "vuu-login" });
    expect(
      appAuthConfig({ auth: "keycloak", keycloakUrl: "https://keycloak" }),
    ).toEqual({ auth: "keycloak", keycloakUrl: "https://keycloak" });
  });
});

describe("configFromEnv", () => {
  it("reads each setting from its variable, skipping empty ones", () => {
    expect(
      configFromEnv({
        VUU_AUTH_URL: "http://vuu/api/authn",
        VUU_EXPLORER_HOST: "",
        VUU_EXPLORER_INSECURE: "true",
        VUU_EXPLORER_PORT: "9000",
        VUU_WEBSOCKET_URL: "wss://vuu/websocket",
      }),
    ).toEqual({
      authUrl: "http://vuu/api/authn",
      insecure: true,
      port: 9000,
      websocketUrl: "wss://vuu/websocket",
    });
  });

  it("rejects a bad port or boolean", () => {
    expect(() => configFromEnv({ VUU_EXPLORER_PORT: "80a" })).toThrow(
      ConfigError,
    );
    expect(() => configFromEnv({ VUU_EXPLORER_INSECURE: "maybe" })).toThrow(
      "VUU_EXPLORER_INSECURE must be true or false",
    );
  });
});

describe("configFromFile", () => {
  const file = path.resolve("/etc/vuu/vuu-explorer.config.json");

  it("reads the explorer block and the Vuu servers", () => {
    expect(
      configFromFile(
        {
          explorer: { port: 5191 },
          "vuu-servers": [
            {
              auth: "keycloak",
              authUrl: "https://vuu:8544/api/authn",
              insecure: true,
              keycloakClientId: "vuu-portal",
              keycloakRealm: "vuu",
              keycloakUrl: "https://keycloak:8180",
              label: "Trading",
              websocketUrl: "wss://vuu:8192/websocket-trading",
            },
            { label: "Local" },
          ],
        },
        file,
      ),
    ).toEqual({
      port: 5191,
      servers: [
        {
          auth: "keycloak",
          authUrl: "https://vuu:8544/api/authn",
          insecure: true,
          keycloakClientId: "vuu-portal",
          keycloakRealm: "vuu",
          keycloakUrl: "https://keycloak:8180",
          label: "Trading",
          websocketUrl: "wss://vuu:8192/websocket-trading",
        },
        { label: "Local" },
      ],
    });
  });

  it("resolves cert and key against the file's directory", () => {
    expect(
      configFromFile(
        { cert: "tls/cert.pem", host: "0.0.0.0", key: "/keys/key.pem" },
        file,
      ),
    ).toEqual({
      cert: path.resolve("/etc/vuu/tls/cert.pem"),
      host: "0.0.0.0",
      key: path.resolve("/keys/key.pem"),
    });
  });

  it("lists at least one Vuu server", () => {
    expect(() => configFromFile({ "vuu-servers": [] }, file)).toThrow(
      "vuu-servers must list a Vuu server",
    );
    expect(() => configFromFile({ "vuu-servers": {} }, file)).toThrow(
      "vuu-servers must be an array",
    );
  });

  it("says where settings of the flat format now belong", () => {
    expect(() =>
      configFromFile({ authUrl: "https://vuu/api/authn", port: 1 }, file),
    ).toThrow(
      'authUrl, port belong in "explorer" (port) or in the Vuu server\'s entry of "vuu-servers"',
    );
  });

  it("rejects unknown settings and wrong types", () => {
    expect(() => configFromFile({ servers: [] }, file)).toThrow(
      "unknown setting servers",
    );
    expect(() => configFromFile({ explorer: { host: "x" } }, file)).toThrow(
      "explorer: unknown setting host; settings are port",
    );
    expect(() =>
      configFromFile({ "vuu-servers": [{ authURL: "x" }] }, file),
    ).toThrow("vuu-servers[0]: unknown setting authURL");
    expect(() =>
      configFromFile({ "vuu-servers": [{ insecure: "yes" }] }, file),
    ).toThrow("insecure must be true or false");
    expect(() =>
      configFromFile({ "vuu-servers": [{}, { label: 1 }] }, file),
    ).toThrow("vuu-servers[1]: label must be a string");
    expect(() => configFromFile([], file)).toThrow("expected a JSON object");
  });
});
