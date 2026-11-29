import {
  Button,
  Overlay,
  OverlayHeader,
  OverlayPanel,
  OverlayPanelContent,
  OverlayTrigger,
} from "@salt-ds/core";
import type { VuuRowDataItemType } from "@vuu-ui/vuu-protocol-types";
import type { KeyboardEvent } from "react";
import type { OwnValuesGuardState } from "./useOwnValuesGuard";

const classBase = "vuuOwnValuesGuard";

/** The rows listed by name; the rest are counted. */
const LISTED_ROWS = 3;

export interface OwnValuesGuardProps extends OwnValuesGuardState {
  formatValue: (value: VuuRowDataItemType) => string;
  onKeep: () => void;
  onReset: () => void;
  onUndo: () => void;
}

/**
 * Asks, after a value is set that the rows below would inherit, what to do
 * about the rows below that set their own value. Enter keeps them, Esc
 * undoes the edit.
 */
export const OwnValuesGuard = ({
  formatValue,
  onKeep,
  onReset,
  onUndo,
  ownValues,
  value,
}: OwnValuesGuardProps) => {
  const count = ownValues.length;
  const header =
    count === 1
      ? "1 row below sets its own value"
      : `${count} rows below set their own value`;
  const keepLabel =
    count === 1 ? `Keep ${formatValue(ownValues[0].value)}` : "Keep theirs";

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onUndo();
    }
  };

  return (
    <Overlay
      onOpenChange={(open) => {
        if (!open) onKeep();
      }}
      open
      placement="bottom-start"
    >
      <OverlayTrigger>
        <span aria-hidden className={`${classBase}-anchor`} />
      </OverlayTrigger>
      <OverlayPanel className={classBase} onKeyDownCapture={handleKeyDown}>
        <OverlayHeader header={header} />
        <OverlayPanelContent>
          <ul className={`${classBase}-rows`}>
            {ownValues.slice(0, LISTED_ROWS).map(({ key, value }) => (
              <li key={key}>
                <span>{key}</span>
                <span className={`${classBase}-value`}>
                  {formatValue(value)}
                </span>
              </li>
            ))}
            {count > LISTED_ROWS ? (
              <li>{`and ${count - LISTED_ROWS} more`}</li>
            ) : null}
          </ul>
          <div className={`${classBase}-actions`}>
            <Button appearance="solid" onClick={onKeep} sentiment="accented">
              {keepLabel}
            </Button>
            <Button appearance="bordered" onClick={onReset}>
              {`Reset to ${formatValue(value)}`}
            </Button>
          </div>
          <div className={`${classBase}-hint`}>
            Enter keeps {count === 1 ? "it" : "them"}. Esc undoes the edit.
          </div>
        </OverlayPanelContent>
      </OverlayPanel>
    </Overlay>
  );
};
