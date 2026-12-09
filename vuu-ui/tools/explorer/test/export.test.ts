// @vitest-environment node
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { exportApp } from "../cli/export.ts";

let tmp: string;
let appDir: string;

const readConfig = (dir: string) =>
  JSON.parse(readFileSync(path.join(dir, "config.json"), "utf8"));

beforeEach(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), "vuu-explorer-export-"));
  appDir = path.join(tmp, "app");
  mkdirSync(path.join(appDir, "assets"), { recursive: true });
  writeFileSync(path.join(appDir, "index.html"), "<p>app</p>");
  writeFileSync(path.join(appDir, "config.json"), "{}");
  writeFileSync(path.join(appDir, "assets", "app.js"), "export {};");
});

afterEach(() => rmSync(tmp, { force: true, recursive: true }));

describe("exportApp", () => {
  it("copies the app, with a config.json that uses its own host by default", () => {
    const outDir = path.join(tmp, "out", "explorer");
    exportApp({ appDir, outDir });
    expect(readFileSync(path.join(outDir, "index.html"), "utf8")).toBe(
      "<p>app</p>",
    );
    expect(existsSync(path.join(outDir, "assets", "app.js"))).toBe(true);
    expect(readConfig(outDir)).toEqual({});
  });

  it("writes the urls it is given", () => {
    const outDir = path.join(tmp, "out");
    exportApp({
      appDir,
      authUrl: "/vuu/api/authn",
      outDir,
      websocketUrl: "wss://vuu.example.com/websocket",
    });
    expect(readConfig(outDir)).toEqual({
      authUrl: "/vuu/api/authn",
      websocketUrl: "wss://vuu.example.com/websocket",
    });
  });

  it("rejects urls the browser can't use", () => {
    const outDir = path.join(tmp, "out");
    expect(() =>
      exportApp({ appDir, authUrl: "vuu/api/authn", outDir }),
    ).toThrow("authUrl must be an http:// or https:// url, or a path");
    expect(() =>
      exportApp({ appDir, outDir, websocketUrl: "/websocket" }),
    ).toThrow("websocketUrl must use the ws or wss protocol");
    expect(existsSync(outDir)).toBe(false);
  });

  it("writes into a directory that isn't empty only with force", () => {
    const outDir = path.join(tmp, "out");
    mkdirSync(outDir);
    writeFileSync(path.join(outDir, "keep.txt"), "mine");
    expect(() => exportApp({ appDir, outDir })).toThrow("is not empty");

    exportApp({ appDir, force: true, outDir });
    expect(existsSync(path.join(outDir, "index.html"))).toBe(true);
    expect(readFileSync(path.join(outDir, "keep.txt"), "utf8")).toBe("mine");
  });

  it("writes the Keycloak settings for keycloak auth", () => {
    const outDir = path.join(tmp, "out");
    exportApp({
      appDir,
      auth: "keycloak",
      keycloakUrl: "https://keycloak:8443",
      outDir,
    });
    expect(readConfig(outDir)).toEqual({
      auth: "keycloak",
      keycloakUrl: "https://keycloak:8443",
    });
  });

  it("needs a Keycloak url for keycloak auth", () => {
    const outDir = path.join(tmp, "out");
    expect(() => exportApp({ appDir, auth: "keycloak", outDir })).toThrow(
      "keycloak auth needs keycloakUrl",
    );
  });
});
