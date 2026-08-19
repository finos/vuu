import React, { useState } from "react";
import { LayoutConfigurator } from "../devtools-box/layout-configurator";
import { LayoutTreeViewer } from "../devtools-tree/layout-tree-viewer";

import { followPathToComponent } from "../..";

// biome-ignore lint/suspicious/noExplicitAny: dev tool, props are untyped
export const ConfigWrapper = ({ children }: any) => {
  const designMode = false;
  const [layout, setLayout] = useState(children);
  const [selectedComponent, setSelectedComponent] = useState(children);

  // biome-ignore lint/suspicious/noExplicitAny: dev tool, props are untyped
  const handleSelection = (selectedPath: any) => {
    const targetComponent = followPathToComponent(layout, selectedPath);
    setSelectedComponent(targetComponent);
  };

  // biome-ignore lint/suspicious/noExplicitAny: dev tool, props are untyped
  const handleChange = (property: any, value: any) => {
    console.log(`change ${property} -> ${value}`);

    const newComponent = React.cloneElement(selectedComponent, {
      style: {
        ...selectedComponent.props.style,
        [property]: value,
      },
    });
    setSelectedComponent(newComponent);
    setLayout(React.cloneElement(layout, {}, newComponent));
  };

  return (
    <div data-design-mode={`${designMode}`}>
      {layout}
      <br />
      <div style={{ display: "flex" }}>
        <LayoutConfigurator
          height={300}
          managedStyle={selectedComponent.props.style}
          width={300}
          onChange={handleChange}
          style={undefined}
        />
        <LayoutTreeViewer
          layout={layout}
          onSelect={handleSelection}
          style={{ width: 300, height: 300, backgroundColor: "#ccc" }}
        />
      </div>
      {/* <StateButton
        defaultChecked={false}
        onChange={(e, value) => setDesignMode(value)}>Design Mode</StateButton> */}
    </div>
  );
};
