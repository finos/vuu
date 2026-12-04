import { isValidNumber } from "@vuu-ui/vuu-utils";
import { useEffect, useReducer, useRef } from "react";

export type PriceDirection = "up" | "down";
/**
 * Two flash names per direction. A new flash in the direction of the last
 * one switches name, so CSS starts the animation again.
 */
export type PriceFlash = "up1" | "up2" | "down1" | "down2";

/**
 * A price that moves again in the same direction within this many ms of
 * its last flash keeps that flash fading rather than restarting it.
 */
export const MIN_FLASH_INTERVAL = 1000;
/**
 * A price that changes again within this many ms of its previous change is
 * 'hot': it shows a steady tint in the direction of its latest move, with
 * no flash.
 */
export const HOT_INTERVAL = 500;
/** A hot price cools down after this many ms without a change. */
export const HOT_EXIT_DELAY = 1000;

export interface PriceMove {
  /** direction of the last move, held until the price moves again */
  direction?: PriceDirection;
  /** the flash to show, undefined once a price is hot */
  flash?: PriceFlash;
  hot: boolean;
}

interface MoveState {
  price?: number;
  direction?: PriceDirection;
  flash?: PriceFlash;
  flashStart: number;
  lastChange: number;
  hotUntil: number;
}

const INITIAL_STATE: MoveState = { flashStart: 0, lastChange: 0, hotUntil: 0 };

const nextFlash = (
  direction: PriceDirection,
  flash?: PriceFlash,
): PriceFlash =>
  direction === "up"
    ? flash === "up1"
      ? "up2"
      : "up1"
    : flash === "down1"
      ? "down2"
      : "down1";

/**
 * Tracks how a price moves from one render to the next. A move is a change
 * that still shows once the price is rounded to `decimals`.
 */
export const usePriceMove = (
  price: number | undefined,
  decimals: number,
): PriceMove => {
  const ref = useRef<MoveState>(INITIAL_STATE);
  const [, coolDown] = useReducer((n: number) => n + 1, 0);
  const prev = ref.current;
  const now = performance.now();

  let { direction, flash, flashStart, lastChange, hotUntil } = prev;

  if (!isValidNumber(price)) {
    direction = flash = undefined;
    hotUntil = 0;
  } else if (
    isValidNumber(prev.price) &&
    price.toFixed(decimals) !== prev.price.toFixed(decimals)
  ) {
    const move: PriceDirection = price > prev.price ? "up" : "down";
    if (now - lastChange < HOT_INTERVAL) {
      hotUntil = now + HOT_EXIT_DELAY;
    }
    const keepCurrentFlash =
      move === direction && flash && now - flashStart < MIN_FLASH_INTERVAL;
    if (!keepCurrentFlash) {
      flash = nextFlash(move, flash);
      flashStart = now;
    }
    direction = move;
    lastChange = now;
  }

  const hot = now < hotUntil;
  if (hot) {
    // a hot price shows a tint, not a flash. Dropping the flash here also
    // means the price does not flash again when it cools down.
    flash = undefined;
  }

  useEffect(() => {
    ref.current = { price, direction, flash, flashStart, lastChange, hotUntil };
    if (hot) {
      const timer = setTimeout(coolDown, hotUntil - performance.now());
      return () => clearTimeout(timer);
    }
  });

  return { direction, flash, hot };
};
