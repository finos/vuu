import { expect, it } from "vitest";
import moduleContainer from "../src/core/module/ModuleContainer";
import { SimulatedNotificationsModule } from "../src/index";

it("registers a NOTIFICATIONS module only when an app creates one", () => {
  expect(moduleContainer.moduleNames).not.toContain("NOTIFICATIONS");
  SimulatedNotificationsModule({ simulate: false });
  expect(moduleContainer.moduleNames).toContain("NOTIFICATIONS");
});
