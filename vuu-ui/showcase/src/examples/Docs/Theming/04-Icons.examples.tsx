import { Icon, IconButton } from "@vuu-ui/vuu-ui-controls";
import "./theming-examples.css";
import "./04-Icons.examples.css";

const iconNames = [
  "active-status",
  "add",
  "arrow-down",
  "arrow-left",
  "arrow-right",
  "arrow-thin-down",
  "arrow-thin-left",
  "arrow-thin-right",
  "arrow-thin-up",
  "arrow-up",
  "box",
  "chevron-double-left",
  "chevron-double-right",
  "chevron-down",
  "chevron-left",
  "chevron-open",
  "chevron-right",
  "close",
  "close-circle",
  "column-2A",
  "column-2B",
  "connecting-status",
  "cross",
  "cross-circle",
  "date",
  "disconnected-status",
  "draggable",
  "edit",
  "ellipsis-vertical",
  "error",
  "eye",
  "eye-off",
  "filter",
  "folder",
  "folder-closed",
  "function",
  "history",
  "info-circle",
  "link",
  "maximize",
  "minus-box",
  "more-horiz",
  "more-vert",
  "open-in",
  "pin-off",
  "pin-on",
  "plus",
  "plus-box",
  "price-arrow",
  "restore",
  "rings",
  "search",
  "settings",
  "sliders",
  "sort-up",
  "sorted-asc",
  "sorted-dsc",
  "split-v",
  "tabs",
  "tick",
  "triangle-down",
  "triangle-right",
  "user",
  "warn-triangle",
];

/** Every icon in vuu-icons, with its name. */
export const IconNames = () => (
  <ul className="docs-iconGallery">
    {iconNames.map((name) => (
      <li className="docs-iconGallery-item" key={name}>
        <Icon name={name} size={16} />
        {name}
      </li>
    ))}
  </ul>
);

/** Icons in three sizes, in another colour, with a label and in a button. */
export const UsingIcons = () => (
  <div className="docs-theming-row">
    <Icon name="history" />
    <Icon name="history" size={16} />
    <Icon name="history" size={24} />
    <Icon
      aria-label="Limit breached"
      className="docs-limitBreached"
      name="warn-triangle"
      size={16}
    />
    <IconButton aria-label="Settings" icon="settings" size={16} />
  </div>
);

/** An icon of your own, used by name. */
export const YourOwnIcon = () => (
  <div className="docs-theming-row">
    <Icon name="docs-bell" size={16} />
    <IconButton aria-label="Alerts" icon="docs-bell" size={16} />
  </div>
);
