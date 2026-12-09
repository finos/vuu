import {
  createPortalPersistenceService,
  InMemoryPersistenceBackend,
  PortalPersistenceProvider,
  type PortalPersistenceService,
  type SavedStateApplicationDescriptor,
  SavedStateProvider,
  useSavedStateDialog,
} from "@vuu-ui/core";
import { Button, FlexLayout } from "@salt-ds/core";
import { useEffect, useState } from "react";

const applications: SavedStateApplicationDescriptor[] = [
  {
    clientIdentifier: "instruments",
    id: "instruments",
    navLocation: "/Reference/Instruments",
    title: "Instruments",
    version: 2,
  },
  {
    clientIdentifier: "orders",
    id: "orders",
    navLocation: "/Trading/Orders",
    title: "Orders",
    version: 1,
  },
];

const createSeededService = async () => {
  const service = createPortalPersistenceService({
    backend: new InMemoryPersistenceBackend(),
    debounceMs: 0,
    user: "showcase",
    window: null,
  });
  const instruments = service.getStore("instruments", 2, {
    title: "Instruments",
  });
  await instruments.ready;
  instruments.set("table/sort", [{ column: "ric" }], {
    group: "Table",
    label: "Sort order",
  });
  instruments.set("table/columns", ["ric", "price"], {
    group: "Table",
    label: "Column layout",
  });
  instruments.set("filters/named", [], {
    group: "Filters",
    label: "Saved filters",
  });
  const orders = service.getStore("orders", 1, { title: "Orders" });
  await orders.ready;
  orders.set("columns", ["side"], { label: "Order columns" });
  await service.flushAll();
  return service;
};

const OpenButtons = () => {
  const { open } = useSavedStateDialog();
  return (
    <FlexLayout gap={1}>
      <Button onClick={() => open()}>All saved state…</Button>
      <Button onClick={() => open("orders")}>Orders saved state…</Button>
    </FlexLayout>
  );
};

/**
 * The Saved state dialog, which lists the state applications have saved and
 * clears it. Two applications have saved state in an in-memory backend.
 */
export const SavedStateDialog = () => {
  const [service, setService] = useState<PortalPersistenceService>();

  useEffect(() => {
    let created: PortalPersistenceService | undefined;
    let disposed = false;
    createSeededService().then((seeded) => {
      if (disposed) {
        seeded.dispose();
      } else {
        created = seeded;
        setService(seeded);
      }
    });
    return () => {
      disposed = true;
      created?.dispose();
    };
  }, []);

  return service ? (
    <PortalPersistenceProvider service={service}>
      <SavedStateProvider applications={applications}>
        <OpenButtons />
      </SavedStateProvider>
    </PortalPersistenceProvider>
  ) : null;
};
