import { describe, expect, it } from "vitest";
import { Range } from "@vuu-ui/vuu-utils";
import { simulModule } from "../src/simul/SimulModule";
import type { TickingArrayDataSource } from "../src/TickingArrayDataSource";

const subscribe = (ds: TickingArrayDataSource) =>
  ds.subscribe({ range: Range(0, 10) }, () => undefined);

describe("VuuModule re-subscribe of a data source", () => {
  it("finds the data source again after it unsubscribes and subscribes again", async () => {
    const ds = simulModule.createDataSource(
      "instruments",
    ) as TickingArrayDataSource;
    const { viewport } = ds;

    await subscribe(ds);
    ds.unsubscribe();
    expect(() => simulModule.getSubscriptionByViewport(viewport)).toThrow();

    await subscribe(ds);
    expect(simulModule.getSubscriptionByViewport(viewport).dataSource).toBe(
      ds,
    );
  });

  it("creates a session data source after the source unsubscribes and subscribes again", async () => {
    const ds = simulModule.createDataSource(
      "instruments",
    ) as TickingArrayDataSource;

    await subscribe(ds);
    ds.unsubscribe();
    await subscribe(ds);

    const session = (await ds.createSessionDataSource(
      "All",
      "edit",
    )) as TickingArrayDataSource;
    expect(session.size).toBeGreaterThan(0);
  });

  it("returns typeahead suggestions after the source unsubscribes and subscribes again", async () => {
    const ds = simulModule.createDataSource(
      "instruments",
    ) as TickingArrayDataSource;

    await subscribe(ds);
    const suggestions = await ds.getTypeaheadSuggestions("ric");
    expect(suggestions.length).toBeGreaterThan(0);

    ds.unsubscribe();
    await subscribe(ds);

    expect(await ds.getTypeaheadSuggestions("ric")).toEqual(suggestions);
  });
});
