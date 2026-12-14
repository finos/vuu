import type { OptimizeStrategy } from "@vuu-ui/vuu-data-types";
import type { VuuRange } from "@vuu-ui/vuu-protocol-types";

const THROTTLE_INTERVAL = 80;
const DEBOUNCE_INTERVAL = 50;

const overlap = (a: VuuRange, b: VuuRange): VuuRange => {
  const from = Math.max(a.from, b.from);
  return { from, to: Math.max(from, Math.min(a.to, b.to)) };
};

const width = ({ from, to }: VuuRange) => to - from;

/**
 * @param resendRows client may have discarded rows it was previously sent.
 * Every row in range must be sent, not just those new to the range.
 */
export type SendRange = (range: VuuRange, resendRows: boolean) => void;

/**
 * Limits how often range changes are sent to the worker. There is a single
 * timer and a single pending range, whichever strategy is in use. So when the
 * strategy changes, an earlier range can never be sent after a later one.
 */
export class RangeRequestSender {
  strategy: OptimizeStrategy = "none";

  #lastSent: VuuRange | undefined;
  #pending: VuuRange | undefined;
  /**
   * The part of the last range sent which has stayed within every range
   * requested since. Client keeps only rows within its current range, so
   * these are the only rows we can be sure it still has.
   */
  #retained: VuuRange | undefined;
  #send: SendRange;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(send: SendRange) {
    this.#send = send;
  }

  request(range: VuuRange) {
    this.#pending = range;
    this.#retained = this.#retained && overlap(this.#retained, range);

    if (this.strategy === "debounce") {
      this.#startTimer(DEBOUNCE_INTERVAL);
    } else if (this.strategy === "none") {
      this.#clearTimer();
      this.#sendPending();
    } else if (this.#timer === undefined) {
      this.#sendPending();
      this.#startTimer(THROTTLE_INTERVAL);
    }
  }

  /**
   * Discard any range not yet sent.
   * @param lastSent range sent to the worker by other means, i.e. subscribe
   */
  reset(lastSent?: VuuRange) {
    this.#clearTimer();
    this.#lastSent = lastSent;
    this.#pending = undefined;
    this.#retained = lastSent;
  }

  #clearTimer() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #startTimer(interval: number) {
    this.#clearTimer();
    this.#timer = setTimeout(this.#handleTimer, interval);
  }

  #handleTimer = () => {
    this.#timer = undefined;
    if (this.#pending) {
      this.#sendPending();
      if (this.strategy === "throttle") {
        this.#startTimer(THROTTLE_INTERVAL);
      }
    }
  };

  #sendPending() {
    const range = this.#pending;
    if (range) {
      const resendRows = this.#rowsMayBeMissing(range);
      this.#lastSent = range;
      this.#retained = range;
      this.#pending = undefined;
      this.#send(range, resendRows);
    }
  }

  /** Worker assumes client has every row common to this range and the last */
  #rowsMayBeMissing(range: VuuRange) {
    return (
      this.#lastSent !== undefined &&
      this.#retained !== undefined &&
      width(overlap(this.#lastSent, range)) > width(this.#retained)
    );
  }
}
