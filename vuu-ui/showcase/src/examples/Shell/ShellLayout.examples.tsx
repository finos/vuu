import {
  PersistenceProvider,
  Shell,
  StaticPersistenceManager,
  WorkspaceProps,
} from "@vuu-ui/vuu-shell";
import { CSSProperties, HTMLAttributes, useMemo } from "react";

const user = { username: "test-user", token: "test-token" };

const htmlAttributes = {
  "data-testid": "shell",
} as HTMLAttributes<HTMLDivElement>;

export const DefaultShell = () => {
  return (
    <Shell
      shellLayoutProps={{
        htmlAttributes: htmlAttributes,
      }}
      user={user}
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
      user={user}
      style={
        {
          "--vuuShell-height": "100%",
          "--vuuShell-width": "100%",
        } as CSSProperties
      }
    ></Shell>
  );
};

export const SimpleShellNoWorkspaceTabs = () => {
  return (
    <Shell
      workspaceProps={{
        showTabs: false,
      }}
      shellLayoutProps={{
        htmlAttributes: htmlAttributes,
      }}
      user={user}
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
      user={user}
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
      user={user}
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
        user={user}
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

export const SimpleShellCustomPlaceholder = () => {
  const persistNothing = useMemo(() => new StaticPersistenceManager({}), []);

  const workspaceProps = useMemo<WorkspaceProps>(() => {
    const placeHolder = {
      type: "Placeholder",
      props: {
        "data-testid": "custom-placeholder",
        style: {
          background: "yellow",
        },
      },
    };
    return {
      layoutJSON: placeHolder,
      layoutPlaceholderJSON: placeHolder,
    };
  }, []);
  return (
    <PersistenceProvider persistenceManager={persistNothing}>
      <Shell
        shellLayoutProps={{
          htmlAttributes: htmlAttributes,
        }}
        workspaceProps={workspaceProps}
        user={user}
        style={
          {
            "--vuuShell-height": "100%",
            "--vuuShell-width": "100%",
          } as CSSProperties
        }
      ></Shell>
    </PersistenceProvider>
  );
};

export const SimpleShellMultiLayouts = () => {
  const persistNothing = useMemo(() => new StaticPersistenceManager({}), []);

  const workspaceProps = useMemo<WorkspaceProps>(() => {
    const layoutPlaceholderJSON = {
      type: "Placeholder",
      props: {
        "data-testid": "custom-placeholder",
        style: {
          background: "yellow",
        },
      },
    };
    const layoutJSON = [
      {
        type: "Placeholder",
        props: {
          style: {
            background: "yellow",
          },
        },
      },
      {
        type: "Placeholder",
        props: {
          "data-testid": "custom-placeholder2",
          style: {
            background: "red",
          },
        },
      },
      {
        type: "Placeholder",
        props: {
          style: {
            background: "green",
          },
        },
      },
    ];
    return {
      layoutJSON,
      layoutPlaceholderJSON,
      activeLayoutIndex: 1,
    };
  }, []);

  return (
    <PersistenceProvider persistenceManager={persistNothing}>
      <Shell
        shellLayoutProps={{
          htmlAttributes: htmlAttributes,
        }}
        workspaceProps={workspaceProps}
        user={user}
        style={
          {
            "--vuuShell-height": "100%",
            "--vuuShell-width": "100%",
          } as CSSProperties
        }
      ></Shell>
    </PersistenceProvider>
  );
};
