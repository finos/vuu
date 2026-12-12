import { Placeholder } from "@vuu-ui/vuu-layout";
import {
  PersistenceProvider,
  Shell,
  StaticPersistenceManager,
} from "@vuu-ui/vuu-shell";
import { registerComponent } from "@vuu-ui/vuu-utils";
import { CSSProperties, HTMLAttributes, useMemo } from "react";

registerComponent("Placeholder", Placeholder, "component");

const htmlAttributes = {
  "data-testid": "shell",
} as HTMLAttributes<HTMLDivElement>;

export const DefaultShell = () => {
  return (
    <Shell
      shellLayoutProps={{
        htmlAttributes: htmlAttributes,
      }}
      style={
        {
          "--vuuShell-height": "100%",
          "--vuuShell-width": "100%",
        } as CSSProperties
      }
    ></Shell>
  );
};

export const SimpleShellCustomHeader = () => {
  const headerStyle: CSSProperties = {
    alignItems: "center",
    background: "yellow",
    display: "flex",
    height: 50,
    padding: "0 18px",
  };
  return (
    <Shell
      shellLayoutProps={{
        appHeader: (
          <header style={headerStyle} title="Custom Header">
            Custom Header
          </header>
        ),
      }}
      style={
        {
          "--vuuShell-height": "100%",
          "--vuuShell-width": "100%",
        } as CSSProperties
      }
    ></Shell>
  );
};

export const FullHeightLeftPanel = () => {
  return (
    <Shell
      shellLayoutProps={{
        SidePanelProps: {
          children: <div className="My Left Side">My left Side</div>,
          sizeOpen: 200,
        },
        layoutTemplateId: "full-height",
      }}
      style={
        {
          "--vuuShell-height": "100%",
          "--vuuShell-width": "100%",
        } as CSSProperties
      }
    />
  );
};

export const FullHeightLeftPanelLeftPanelClosed = () => {
  return (
    <Shell
      shellLayoutProps={{
        SidePanelProps: {
          children: <div className="My Left Side">My left Side</div>,
          open: false,
          sizeOpen: 200,
          sizeClosed: 60,
        },
        layoutTemplateId: "full-height",
      }}
      style={
        {
          "--vuuShell-height": "100%",
          "--vuuShell-width": "100%",
        } as CSSProperties
      }
    />
  );
};

export const InlayLeftPanel = () => {
  const persistNothing = useMemo(() => new StaticPersistenceManager({}), []);
  return (
    <PersistenceProvider persistenceManager={persistNothing}>
      <Shell
        shellLayoutProps={{
          SidePanelProps: {
            children: <div className="My Left Side">My left Side</div>,
            sizeOpen: 200,
          },
          layoutTemplateId: "inlay",
        }}
        style={
          {
            "--vuuShell-height": "100%",
            "--vuuShell-width": "100%",
          } as CSSProperties
        }
      />
    </PersistenceProvider>
  );
};
