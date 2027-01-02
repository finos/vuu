import {
  Button,
  SidePanel,
  SidePanelCloseButton,
  SidePanelContent,
  SidePanelHeader,
  SidePanelProvider,
  SidePanelTitle,
  SidePanelTrigger,
} from "@salt-ds/core";
import {
  SplitPane,
  SplitPaneProps,
  SplitterMovedHandler,
} from "@vuu-ui/vuu-ui-controls";
import { useCallback, useState } from "react";

const styles = `
  .SplitPaneExample {
    border: solid 1px lightgray;
    height: 400px;
    width: 600px;
  }
  .SplitPaneExample-pane {
    align-items: center;
    display: flex;
    justify-content: center;
  }
  .SplitPaneExample-fixed {
    background: ivory;
    flex-basis: 200px;
  }
  .SplitPaneExample-fill {
    background: aliceblue;
    flex: 1;
  }
`;

const SplitPaneTemplate = ({
  direction = "row",
  onSplitterMoved,
  ...props
}: Partial<SplitPaneProps>) => {
  const [sizes, setSizes] = useState("");
  const handleSplitterMoved = useCallback<SplitterMovedHandler>(
    (sizes) => {
      setSizes(sizes.map((size) => Math.round(size)).join(","));
      onSplitterMoved?.(sizes);
    },
    [onSplitterMoved],
  );
  return (
    <>
      <style>{styles}</style>
      <SplitPane
        {...props}
        className="SplitPaneExample"
        data-testid="split-pane"
        direction={direction}
        onSplitterMoved={handleSplitterMoved}
      >
        <div
          className="SplitPaneExample-pane SplitPaneExample-fixed"
          data-testid="pane-1"
        >
          Pane 1
        </div>
        <div
          className="SplitPaneExample-pane SplitPaneExample-fill"
          data-testid="pane-2"
        >
          Pane 2
        </div>
      </SplitPane>
      <input data-testid="sizes" readOnly value={sizes} />
    </>
  );
};

export const DefaultSplitPane = () => <SplitPaneTemplate />;

export const ColumnSplitPane = () => <SplitPaneTemplate direction="column" />;

export const SplitPaneWithGap = () => (
  <SplitPaneTemplate gap={1} padding={1} splitterSize={5} />
);

export const SplitPaneMinMaxSizes = () => (
  <>
    <style>{`
      ${styles}
      .SplitPaneMinMaxSizes-pane1 {
        max-width: 400px;
        min-width: 100px;
      }
      .SplitPaneMinMaxSizes-pane2 {
        min-width: 150px;
      }
    `}</style>
    <SplitPane className="SplitPaneExample" data-testid="split-pane">
      <div
        className="SplitPaneExample-pane SplitPaneExample-fixed SplitPaneMinMaxSizes-pane1"
        data-testid="pane-1"
      >
        min 100, max 400
      </div>
      <div
        className="SplitPaneExample-pane SplitPaneExample-fill SplitPaneMinMaxSizes-pane2"
        data-testid="pane-2"
      >
        min 150
      </div>
    </SplitPane>
  </>
);

export const NestedSplitPanes = () => (
  <>
    <style>{`
      ${styles}
      .NestedSplitPanes {
        height: 600px;
        width: 800px;
      }
      .NestedSplitPanes-content {
        display: flex;
        flex: 1;
      }
      .NestedSplitPanes-inner {
        flex: 1;
      }
      .NestedSplitPanes-details {
        background: honeydew;
        flex-basis: 150px;
      }
    `}</style>
    <SplitPane className="NestedSplitPanes">
      <div className="SplitPaneExample-pane SplitPaneExample-fixed">
        Navigation
      </div>
      <div className="NestedSplitPanes-content">
        <SplitPane className="NestedSplitPanes-inner" direction="column">
          <div className="SplitPaneExample-pane SplitPaneExample-fill">
            Main
          </div>
          <div className="SplitPaneExample-pane NestedSplitPanes-details">
            Details
          </div>
        </SplitPane>
      </div>
    </SplitPane>
  </>
);

export const SplitPaneSingleChild = () => {
  const [showSecondPane, setShowSecondPane] = useState(true);
  return (
    <>
      <style>{`
        ${styles}
        .SplitPaneSingleChild-pane1 {
          flex-grow: 1;
        }
      `}</style>
      <Button onClick={() => setShowSecondPane((show) => !show)}>
        Toggle second pane
      </Button>
      <SplitPane className="SplitPaneExample">
        <div className="SplitPaneExample-pane SplitPaneExample-fixed SplitPaneSingleChild-pane1">
          Pane 1
        </div>
        {showSecondPane ? (
          <div className="SplitPaneExample-pane SplitPaneExample-fill">
            Pane 2
          </div>
        ) : null}
      </SplitPane>
    </>
  );
};

/** The SidePanel animates open and closed, and is resized by the Splitter */
export const SplitPaneWithSidePanel = () => (
  <SidePanelProvider>
    <style>{`
      ${styles}
      .SplitPaneWithSidePanel {
        width: 800px;
      }
      .SplitPaneWithSidePanel-panel {
        min-width: 200px;
      }
    `}</style>
    <SplitPane
      className="SplitPaneExample SplitPaneWithSidePanel"
      data-testid="split-pane"
    >
      <div
        className="SplitPaneExample-pane SplitPaneExample-fill"
        data-testid="pane-1"
      >
        <SidePanelTrigger>
          <Button>Toggle panel</Button>
        </SidePanelTrigger>
      </div>
      <SidePanel className="SplitPaneWithSidePanel-panel" data-testid="pane-2">
        <SidePanelHeader>
          <SidePanelTitle>Details</SidePanelTitle>
          <SidePanelCloseButton />
        </SidePanelHeader>
        <SidePanelContent>Content</SidePanelContent>
      </SidePanel>
    </SplitPane>
  </SidePanelProvider>
);

export const SplitPaneChangeDirection = () => {
  const [direction, setDirection] = useState<"row" | "column">("row");
  return (
    <>
      <Button
        onClick={() => setDirection((d) => (d === "row" ? "column" : "row"))}
      >
        Change direction
      </Button>
      <SplitPaneTemplate direction={direction} />
    </>
  );
};
