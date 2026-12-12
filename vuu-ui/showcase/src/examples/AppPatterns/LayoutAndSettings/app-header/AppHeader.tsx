import { IconButton } from "@vuu-ui/vuu-ui-controls";
import cx from "clsx";
import type { HTMLAttributes } from "react";

import "./AppHeader.css";

const classBase = "vuuAppHeader";
export interface AppHeaderProps extends HTMLAttributes<HTMLDivElement> {
  onShowLayouts: () => void;
  onShowSettings: () => void;
}

export const AppHeader = ({
  className: classNameProp,
  onShowLayouts,
  onShowSettings,
  ...htmlAttributes
}: AppHeaderProps) => (
  <div className={cx(classBase, classNameProp)} {...htmlAttributes}>
    <IconButton
      aria-label="Layout & Components"
      className={`${classBase}-menuItem`}
      data-embedded
      icon="tabs"
      onClick={onShowLayouts}
      size={24}
      variant="secondary"
    />
    <IconButton
      aria-label="Settings"
      className={`${classBase}-menuItem`}
      data-embedded
      icon="settings"
      onClick={onShowSettings}
      size={20}
      variant="secondary"
    />
  </div>
);
