/** The most time a chart can show, in seconds. */
export const SERIES_SECONDS = 15 * 60;

export type Traffic = { messages: number; rows: number; size: number };

const NO_TRAFFIC: Traffic = { messages: 0, rows: 0, size: 0 };

export const toSecond = (time: number) => Math.floor(time / 1000);

/** Traffic in each of the last 15 minutes' seconds. */
export class TrafficSeries {
  #buckets: (Traffic & { second: number })[] = [];

  add(time: number, { messages, rows, size }: Traffic) {
    const second = toSecond(time);
    const index = second % SERIES_SECONDS;
    let bucket = this.#buckets[index];
    if (bucket?.second !== second) {
      bucket = { ...NO_TRAFFIC, second };
      this.#buckets[index] = bucket;
    }
    bucket.messages += messages;
    bucket.rows += rows;
    bucket.size += size;
  }

  at(second: number): Traffic {
    const bucket = this.#buckets[second % SERIES_SECONDS];
    return bucket?.second === second ? bucket : NO_TRAFFIC;
  }

  /** Average traffic a second, over the seconds from (included) to (not). */
  rate(from: number, to: number): Traffic {
    const seconds = Math.max(1, to - from);
    const total = { ...NO_TRAFFIC };
    for (let second = from; second < to; second++) {
      const { messages, rows, size } = this.at(second);
      total.messages += messages;
      total.rows += rows;
      total.size += size;
    }
    return {
      messages: total.messages / seconds,
      rows: total.rows / seconds,
      size: total.size / seconds,
    };
  }
}
