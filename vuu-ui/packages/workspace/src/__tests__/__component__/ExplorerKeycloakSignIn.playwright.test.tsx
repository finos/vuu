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
