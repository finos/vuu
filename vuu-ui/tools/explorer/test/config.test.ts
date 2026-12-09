// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ConfigError,
  DEFAULT_CONFIG,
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
      authUrl: "http://vuu:8080/api/authn",
      host: "0.0.0.0",
      port: 1,
    });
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

  it("resolves cert and key against the file's directory", () => {
    expect(
      configFromFile(
        { cert: "tls/cert.pem", key: "/keys/key.pem", port: 443 },
        file,
      ),
    ).toEqual({
      cert: path.resolve("/etc/vuu/tls/cert.pem"),
      key: path.resolve("/keys/key.pem"),
      port: 443,
    });
  });

  it("rejects unknown settings and wrong types", () => {
    expect(() => configFromFile({ authURL: "x" }, file)).toThrow(
      "unknown setting authURL",
    );
    expect(() => configFromFile({ insecure: "yes" }, file)).toThrow(
      "insecure must be true or false",
    );
    expect(() => configFromFile([], file)).toThrow("expected a JSON object");
  });
});
