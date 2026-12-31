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
  serverLabel,
} from "../cli/config.ts";

/** Every Vuu server names its app and environment. */
const named = { app: "trading", environment: "uat" };

describe("resolveConfig", () => {
  it("uses the defaults for what isn't set", () => {
    expect(resolveConfig(named)).toEqual({
      ...DEFAULT_CONFIG,
      servers: [{ ...DEFAULT_SERVER, ...named }],
    });
  });

  it("needs each Vuu server's app and environment", () => {
    expect(() => resolveConfig()).toThrow(
      "each Vuu server needs app and environment (--app, --environment)",
    );
    expect(() =>
      resolveConfig({}, {}, { servers: [named, { app: "refdata" }] }),
    ).toThrow("vuu-servers[1]: each Vuu server needs environment");
  });

  it("labels a server '<app> (<environment>)' unless given a label", () => {
    expect(serverLabel(named)).toBe("trading (uat)");
    expect(serverLabel({ ...named, label: "Trading UAT" })).toBe("Trading UAT");
  });

  it("takes flags over environment over file", () => {
    const flags = { port: 1 };
    const env = { port: 2, host: "0.0.0.0" };
    const file = {
      ...named,
      port: 3,
      host: "example",
      restfulUrl: "http://vuu:8080/api/authn",
    };
    expect(resolveConfig(flags, env, file)).toEqual({
      ...DEFAULT_CONFIG,
      host: "0.0.0.0",
      port: 1,
      servers: [
        {
          ...DEFAULT_SERVER,
          ...named,
          restfulUrl: "http://vuu:8080/api/authn",
        },
      ],
    });
  });

  it("uses the file's Vuu servers, in order, over the defaults", () => {
    const file = {
      port: 3,
      servers: [
        { ...named, label: "One", websocketUrl: "wss://one/websocket" },
        { ...named, restfulUrl: "https://two/api/authn", label: "Two" },
      ],
    };
    expect(resolveConfig({}, {}, file)).toEqual({
      ...DEFAULT_CONFIG,
      port: 3,
      servers: [
        {
          ...DEFAULT_SERVER,
          ...named,
          label: "One",
          websocketUrl: "wss://one/websocket",
        },
        {
          ...DEFAULT_SERVER,
          ...named,
          restfulUrl: "https://two/api/authn",
          label: "Two",
        },
      ],
    });
  });

  it("lets Vuu server options replace the file's servers with one", () => {
    const file = { servers: [{ label: "One" }, { label: "Two" }] };
    expect(
      resolveConfig(
        { ...named, websocketUrl: "wss://flag/websocket" },
        {},
        file,
      ).servers,
    ).toEqual([
      { ...DEFAULT_SERVER, ...named, websocketUrl: "wss://flag/websocket" },
    ]);
  });

  it("names the file's server whose settings are wrong", () => {
    expect(() =>
      resolveConfig(
        {},
        {},
        { servers: [named, { ...named, auth: "keycloak" }] },
      ),
    ).toThrow("vuu-servers[1]: keycloak auth needs authUrl");
  });

  it("rejects urls with the wrong protocol", () => {
    expect(() =>
      resolveConfig({ ...named, websocketUrl: "https://vuu/websocket" }),
    ).toThrow("websocketUrl must use the ws or wss protocol");
    expect(() =>
      resolveConfig({ ...named, restfulUrl: "vuu/api/authn" }),
    ).toThrow('restfulUrl is not a url: "vuu/api/authn"');
  });

  it("refuses authUrl, the Keycloak server, without keycloak auth", () => {
    expect(() =>
      resolveConfig(
        {},
        {},
        { servers: [{ ...named, authUrl: "https://vuu/api/login" }] },
      ),
    ).toThrow(
      "vuu-servers[0]: authUrl is the Keycloak server, for keycloak auth; the Vuu server's login url is restfulUrl",
    );
  });

  it("needs cert and key together", () => {
    expect(() => resolveConfig({ ...named, cert: "cert.pem" })).toThrow(
      "cert and key must be given together",
    );
  });
});

describe("keycloak auth", () => {
  it("is vuu-login unless set", () => {
    expect(resolveConfig(named).servers[0].auth).toBe("vuu-login");
  });

  it("needs a Keycloak url, http or https", () => {
    expect(() => resolveConfig({ ...named, auth: "keycloak" })).toThrow(
      "keycloak auth needs authUrl",
    );
    expect(() =>
      resolveConfig({ ...named, auth: "keycloak", authUrl: "wss://keycloak" }),
    ).toThrow("authUrl must use the http or https protocol");
  });

  it("takes each Keycloak setting from flags over environment over file", () => {
    const flags = { authRealm: "flags-realm" };
    const env = { authClientId: "env-client", authRealm: "env-realm" };
    const file = {
      ...named,
      auth: "keycloak" as const,
      authClientId: "file-client",
      authUrl: "https://keycloak:8443",
    };
    expect(resolveConfig(flags, env, file).servers).toEqual([
      {
        ...DEFAULT_SERVER,
        ...named,
        auth: "keycloak",
        authClientId: "env-client",
        authRealm: "flags-realm",
        authUrl: "https://keycloak:8443",
      },
    ]);
  });

  it("reads the Keycloak settings from the environment", () => {
    expect(
      configFromEnv({
        VUU_EXPLORER_AUTH: "keycloak",
        VUU_AUTH_CLIENT_ID: "explorer",
        VUU_AUTH_REALM: "trading",
        VUU_AUTH_URL: "https://keycloak:8443",
      }),
    ).toEqual({
      auth: "keycloak",
      authClientId: "explorer",
      authRealm: "trading",
      authUrl: "https://keycloak:8443",
    });
  });

  it("reads restfulMethod, GET or POST, from flags, environment or file", () => {
    expect(configFromEnv({ VUU_RESTFUL_METHOD: "post" })).toEqual({
      restfulMethod: "POST",
    });
    expect(
      configFromFile(
        { "vuu-servers": [{ restfulMethod: "GET" }] },
        "/x/config.json",
      ).servers,
    ).toEqual([{ restfulMethod: "GET" }]);
    expect(() => configFromEnv({ VUU_RESTFUL_METHOD: "PUT" })).toThrow(
      'VUU_RESTFUL_METHOD: restfulMethod must be GET or POST, not "PUT"',
    );
  });

  it("refuses restfulMethod without keycloak auth", () => {
    expect(() => resolveConfig({ ...named, restfulMethod: "GET" })).toThrow(
      "restfulMethod is for keycloak auth",
    );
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
      appAuthConfig({ auth: "vuu-login", authUrl: "https://keycloak" }),
    ).toEqual({ auth: "vuu-login" });
    expect(
      appAuthConfig({ auth: "keycloak", authUrl: "https://keycloak" }),
    ).toEqual({ auth: "keycloak", authUrl: "https://keycloak" });
  });
});

describe("configFromEnv", () => {
  it("reads each setting from its variable, skipping empty ones", () => {
    expect(
      configFromEnv({
        VUU_RESTFUL_URL: "http://vuu/api/authn",
        VUU_EXPLORER_HOST: "",
        VUU_EXPLORER_INSECURE: "true",
        VUU_EXPLORER_LOG_HTTP: "yes",
        VUU_EXPLORER_PORT: "9000",
        VUU_WEBSOCKET_URL: "wss://vuu/websocket",
      }),
    ).toEqual({
      restfulUrl: "http://vuu/api/authn",
      insecure: true,
      logHttp: true,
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
          explorer: { logHttp: true, port: 5191 },
          "vuu-servers": [
            {
              auth: "keycloak",
              restfulUrl: "https://vuu:8544/api/authn",
              insecure: true,
              authClientId: "vuu-portal",
              authRealm: "vuu",
              authUrl: "https://keycloak:8180",
              label: "Trading",
              websocketUrl: "wss://vuu:8192/websocket-trading",
            },
            { label: "Local" },
          ],
        },
        file,
      ),
    ).toEqual({
      logHttp: true,
      port: 5191,
      servers: [
        {
          auth: "keycloak",
          restfulUrl: "https://vuu:8544/api/authn",
          insecure: true,
          authClientId: "vuu-portal",
          authRealm: "vuu",
          authUrl: "https://keycloak:8180",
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
      configFromFile({ restfulUrl: "https://vuu/api/authn", port: 1 }, file),
    ).toThrow(
      'restfulUrl, port belong in "explorer" (port, logHttp) or in the Vuu server\'s entry of "vuu-servers"',
    );
  });

  it("says what renamed settings are now called", () => {
    expect(() =>
      configFromFile(
        { "vuu-servers": [{ keycloakRealm: "vuu", keycloakUrl: "https://k" }] },
        file,
      ),
    ).toThrow(
      "vuu-servers[0]: keycloakRealm is now authRealm, keycloakUrl is now authUrl",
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
      configFromFile({ explorer: { logHttp: "yes" } }, file),
    ).toThrow("explorer: logHttp must be true or false");
    expect(() =>
      configFromFile({ "vuu-servers": [{}, { label: 1 }] }, file),
    ).toThrow("vuu-servers[1]: label must be a string");
    expect(() => configFromFile([], file)).toThrow("expected a JSON object");
  });
});

describe("savedFilters", () => {
  const file = "/x/vuu-explorer.config.json";
  const savedFilters = {
    "SIMUL:instruments": [
      { name: "EUR", op: "=", column: "currency", value: "EUR" },
    ],
  };

  it("reads a Vuu server's saved filters", () => {
    expect(configFromFile({ "vuu-servers": [{ savedFilters }] }, file)).toEqual(
      { servers: [{ savedFilters }] },
    );
    expect(
      resolveConfig(
        configFromFile({ "vuu-servers": [{ ...named, savedFilters }] }, file),
      ).servers[0].savedFilters,
    ).toEqual(savedFilters);
  });

  it("refuses saved filters that aren't filters by table", () => {
    const servers = (savedFilters: unknown) => ({
      "vuu-servers": [{ savedFilters }],
    });
    expect(() => configFromFile(servers([]), file)).toThrow(
      'vuu-servers[0]: savedFilters must be a JSON object of filters by table, "<module>:<table>"',
    );
    expect(() => configFromFile(servers({ instruments: [] }), file)).toThrow(
      'savedFilters: "instruments" must name a table as "<module>:<table>"',
    );
    expect(() =>
      configFromFile(servers({ "SIMUL:instruments": {} }), file),
    ).toThrow("savedFilters: SIMUL:instruments must be an array of filters");
    expect(() =>
      configFromFile(servers({ "SIMUL:instruments": [{ op: "=" }] }), file),
    ).toThrow("savedFilters: SIMUL:instruments[0] needs a name");
    expect(() =>
      configFromFile(servers({ "SIMUL:instruments": [{ name: "EUR" }] }), file),
    ).toThrow("savedFilters: SIMUL:instruments[0] (EUR) needs an op");
    expect(() =>
      configFromFile(
        servers({
          "SIMUL:instruments": [
            { name: "EUR", op: "=" },
            { name: "EUR", op: "!=" },
          ],
        }),
        file,
      ),
    ).toThrow(
      'savedFilters: SIMUL:instruments has more than one filter named "EUR"',
    );
  });
});
