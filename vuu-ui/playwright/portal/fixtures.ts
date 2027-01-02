import { test as base, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

type PortalApp = { directory: string; name: string; port: number };

const vuuUiRoot = path.resolve(import.meta.dirname, "../..");

const { hosts, remotes } = JSON.parse(
  fs.readFileSync(path.join(vuuUiRoot, "portal-serve.config.json"), "utf8"),
) as { hosts: PortalApp[]; remotes: PortalApp[] };

const directories = new Map(
  [...hosts, ...remotes].map(({ directory, port }) => [
    `http://localhost:${port}`,
    path.join(vuuUiRoot, directory),
  ]),
);

const isFile = (filePath: string) =>
  fs.statSync(filePath, { throwIfNoEntry: false })?.isFile() ?? false;

/**
 * A page whose requests to the host and its modules are answered from their
 * build output, as `portal:serve` does. Nothing listens on the ports, so the
 * tests don't depend on what else is running. Other requests fail, as they
 * do when the sign-in service and the Vuu servers are down.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/*", (route) => {
      const { origin, pathname } = new URL(route.request().url());
      const directory = directories.get(origin);
      if (directory === undefined) return route.abort("connectionrefused");

      const filePath = path.join(directory, decodeURIComponent(pathname));
      const headers = { "access-control-allow-origin": "*" };
      if (isFile(filePath)) return route.fulfill({ headers, path: filePath });
      // A path of the app, rather than a file that the build lacks
      return path.extname(pathname) === ""
        ? route.fulfill({ headers, path: path.join(directory, "index.html") })
        : route.fulfill({ headers, status: 404 });
    });

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await use(page);
    expect(errors, "uncaught errors in the page").toEqual([]);
  },
});

export { expect };
