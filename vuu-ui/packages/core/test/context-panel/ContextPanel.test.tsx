import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ContextPanelProvider,
  type ShowContextPanel,
  useContextPanel,
  useHideContextPanel,
} from "../../src/context-panel";

let show: ShowContextPanel | undefined;
let hide: (() => void) | undefined;

const Consumer = () => {
  show = useContextPanel();
  hide = useHideContextPanel();
  return null;
};

describe("ContextPanelProvider", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    show = undefined;
    hide = undefined;
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("warns when there is no provider", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    act(() => root.render(<Consumer />));
    show?.(<p />, "Title");
    expect(warn).toHaveBeenCalledOnce();
    expect(hide).toBeUndefined();
  });

  it("uses the implementation it is given", () => {
    const showContextPanel = vi.fn();
    const hideContextPanel = vi.fn();
    act(() =>
      root.render(
        <ContextPanelProvider
          hideContextPanel={hideContextPanel}
          showContextPanel={showContextPanel}
        >
          <Consumer />
        </ContextPanelProvider>,
      ),
    );
    const content = <p />;
    show?.(content, "Title", { a: 1 });
    hide?.();
    expect(showContextPanel).toHaveBeenCalledWith(content, "Title", { a: 1 });
    expect(hideContextPanel).toHaveBeenCalledOnce();
  });

  it("resolves named components and delegates to an inherited implementation", () => {
    const showContextPanel = vi.fn();
    const hideContextPanel = vi.fn();
    const resolved = <p data-resolved />;
    const resolveComponent = vi.fn(() => resolved);
    act(() =>
      root.render(
        <ContextPanelProvider
          hideContextPanel={hideContextPanel}
          showContextPanel={showContextPanel}
        >
          <ContextPanelProvider resolveComponent={resolveComponent}>
            <Consumer />
          </ContextPanelProvider>
        </ContextPanelProvider>,
      ),
    );
    show?.("ColumnPicker", "Columns", { b: 2 });
    hide?.();
    expect(resolveComponent).toHaveBeenCalledWith("ColumnPicker", { b: 2 });
    expect(showContextPanel).toHaveBeenCalledWith(resolved, "Columns", {
      b: 2,
    });
    expect(hideContextPanel).toHaveBeenCalledOnce();
  });

  it("throws for an unresolved named component without an implementation", () => {
    act(() =>
      root.render(
        <ContextPanelProvider>
          <Consumer />
        </ContextPanelProvider>,
      ),
    );
    expect(() => show?.("ColumnPicker", "Columns")).toThrow(
      'Context panel component "ColumnPicker" requires a configured resolver',
    );
  });
});
