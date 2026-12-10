import { expect, test } from "../../../../../playwright/fixtures";

const example = "VuuExplorer/Explorer/KeycloakSignIn";

test.describe("Vuu Explorer: Keycloak sign-in", () => {
  test("signs in without a login form", async ({ mount, page }) => {
    await mount(example);
    await expect(page.getByText("Signed in as keycloak-user")).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
  });

  for (const [failure, reason] of [
    [
      "identity-provider-unavailable",
      "Keycloak can't be reached at https://keycloak:8443.",
    ],
    [
      "authentication-rejected",
      "The Vuu server did not accept your Keycloak sign-in.",
    ],
    [
      "authorization-denied",
      "You are signed in to Keycloak, but not allowed to use this Vuu server.",
    ],
    ["service-unavailable", "The Vuu server's sign-in service is unavailable."],
    [
      "not-connected",
      "Unable to connect to wss://vuu:8090/websocket: rejected",
    ],
    [
      "redirect-uri-rejected",
      "Keycloak won't send you back to http://localhost:5190/: it isn't a valid redirect URI of client vuu-portal in realm vuu. Ask your Keycloak administrator to add http://localhost:5190/* as a valid redirect URI and http://localhost:5190 as a web origin on that client",
    ],
    [
      "web-origin-rejected",
      "http://localhost:5190 isn't a web origin of client vuu-portal in realm vuu, so the browser blocks the token Keycloak sends. Ask your Keycloak administrator to add http://localhost:5190 as a web origin on that client.",
    ],
    [
      "client-not-found",
      "Keycloak at https://keycloak:8443 has no client vuu-portal in realm vuu.",
    ],
    ["realm-not-found", "Keycloak at https://keycloak:8443 has no realm vuu."],
    [
      "rejected",
      "Keycloak at https://keycloak:8443 refused the sign-in request (400).",
    ],
  ]) {
    test(`says why sign-in failed: ${failure}`, async ({ mount, page }) => {
      await mount(example, { failures: [failure] });
      const alert = page.getByRole("alert");
      await expect(alert).toContainText("Sign-in failed");
      await expect(alert).toContainText(reason);
    });
  }

  test("tries again until sign-in succeeds", async ({ mount, page }) => {
    await mount(example, {
      failures: ["identity-provider-unavailable", "service-unavailable"],
    });
    const tryAgain = page.getByRole("button", { name: "Try again" });

    await tryAgain.click();
    await expect(page.getByRole("alert")).toContainText(
      "sign-in service is unavailable",
    );

    await tryAgain.click();
    await expect(page.getByText("Signed in as keycloak-user")).toBeVisible();
  });
});
