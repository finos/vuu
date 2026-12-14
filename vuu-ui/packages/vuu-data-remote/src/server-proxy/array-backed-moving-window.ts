import { VuuRange, VuuRow } from "@vuu-ui/vuu-protocol-types";
import { logger, WindowRange } from "@vuu-ui/vuu-utils";

const log = logger("array-backed-moving-window");

function dataIsUnchanged(newRow: VuuRow, existingRow?: VuuRow) {
  if (!existingRow) {
    return false;
  }

  if (existingRow.data.length !== newRow.data.length) {
    return false;
  }

  if (existingRow.sel !== newRow.sel) {
    return false;
  }

  for (let i = 0; i < existingRow.data.length; i++) {
    if (existingRow.data[i] !== newRow.data[i]) {
      return false;
    }
  }
  return true;
}

export class ArrayBackedMovingWindow {
  #range: WindowRange;

  private internalData: VuuRow[];
  private rowsWithinRange: number;

  public clientRange: WindowRange;
  public rowCount: number;

  // Note, the buffer is already accounted for in the range passed in here
  constructor(
    { from: clientFrom, to: clientTo }: VuuRange,
    { from, to }: VuuRange,
    bufferSize: number,
  ) {
    this.clientRange = new WindowRange(clientFrom, clientTo);
    this.#range = new WindowRange(from, to);
    //internal data is always 0 based, we add range.from to determine an offset
    this.internalData = new Array(bufferSize);
    this.rowsWithinRange = 0;
    this.rowCount = 0;
  }

  get range() {
    return this.#range;
  }

  // get hasAllRowsWithinRange(): boolean {
  //   return (
  //     this.rowsWithinRange === this.clientRange.to - this.clientRange.from ||
  //     (this.rowCount > 0 &&
  //       this.clientRange.from + this.rowsWithinRange === this.rowCount)
  //   );
  // }

  setRowCount = (rowCount: number) => {
    log.info?.(`setRowCount ${rowCount}`);
    const dataLength = Math.max(0, rowCount - this.#range.from);
    if (dataLength < this.internalData.length) {
      this.internalData.length = dataLength;
    }
    if (rowCount < this.rowCount) {
      // Brute force, works
      this.rowsWithinRange = 0;
      const end = Math.min(rowCount, this.clientRange.to);
      for (let i = this.clientRange.from; i < end; i++) {
        const rowIndex = i - this.#range.from;
        if (this.internalData[rowIndex] !== undefined) {
          this.rowsWithinRange += 1;
        }
      }
    }
    this.rowCount = rowCount;
  };

  /** Number of rows in the client range which exist on server but are not held here */
  get missingRowCount() {
    const { from, to } = this.clientRange;
    let count = 0;
    for (let i = from; i < Math.min(to, this.rowCount); i++) {
      if (this.getAtIndex(i) === undefined) {
        count += 1;
      }
    }
    return count;
  }

  setAtIndex(row: VuuRow) {
    const { rowIndex: index } = row;
    const internalIndex = index - this.#range.from;
    //TODO measure the performance impact of this check
    if (dataIsUnchanged(row, this.internalData[internalIndex])) {
      return false;
    }
    const isWithinClientRange = this.isWithinClientRange(index);
    if (isWithinClientRange || this.isWithinRange(index)) {
      if (!this.internalData[internalIndex] && isWithinClientRange) {
        this.rowsWithinRange += 1;
      }
      this.internalData[internalIndex] = row;
    }
    return isWithinClientRange;
  }

  getAtIndex(index: number): VuuRow | undefined {
    return this.#range.isWithin(index) &&
      this.internalData[index - this.#range.from] != null
      ? this.internalData[index - this.#range.from]
      : undefined;
  }

  isWithinRange(index: number): boolean {
    return this.#range.isWithin(index);
  }

  isWithinClientRange(index: number): boolean {
    return this.clientRange.isWithin(index);
  }

  /**
   * Returns the cached rows which are newly within the client range or, with
   * allRows, every cached row within the client range.
   */
  setClientRange(from: number, to: number, allRows = false): VuuRow[] {
    log.debug?.(`setClientRange ${from} - ${to}`);

    const currentFrom = this.clientRange.from;
    const currentTo = Math.min(this.clientRange.to, this.rowCount);

    if (!allRows && from === currentFrom && to === currentTo) {
      // currentTo may have been clamped to rowCount, the requested range
      // must still be stored, else rows added later will be missed.
      this.clientRange.to = to;
      return [];
    }

    const originalRange = this.clientRange.copy();
    this.clientRange.from = from;
    this.clientRange.to = to;
    this.rowsWithinRange = 0;
    for (let i = from; i < to; i++) {
      const internalIndex = i - this.#range.from;
      if (this.internalData[internalIndex]) {
        this.rowsWithinRange += 1;
      }
    }

    const clientRows: VuuRow[] = [];
    const offset = this.#range.from;

    // Unless allRows, return every row within the new client range that was not
    // within the original client range. Range may have grown at both ends.
    for (let i = from; i < to; i++) {
      if (allRows || i < originalRange.from || i >= originalRange.to) {
        const row = this.internalData[i - offset];
        if (row) {
          clientRows.push(row);
        }
      }
    }

    return clientRows;
  }

  setRange(from: number, to: number) {
    if (from !== this.#range.from || to !== this.#range.to) {
      log.debug?.(`setRange ${from} - ${to}`);
      const [overlapFrom, overlapTo] = this.#range.overlap(from, to);
      const newData: VuuRow[] = new Array(to - from);
      this.rowsWithinRange = 0;

      for (let i = overlapFrom; i < overlapTo; i++) {
        const row = this.getAtIndex(i);
        if (row) {
          const index = i - from;
          newData[index] = row;
          if (this.isWithinClientRange(i)) {
            this.rowsWithinRange += 1;
          }
        }
      }

      this.internalData = newData;
      this.#range.from = from;
      this.#range.to = to;
    } else {
      log.debug?.(`setRange ${from} - ${to} IGNORED because not changed`);
    }
  }

  //TODO temp
  get data() {
    return this.internalData;
  }

  getData(): VuuRow[] {
    const { from, to } = this.#range;
    const { from: clientFrom, to: clientTo } = this.clientRange;
    const startOffset = Math.max(0, clientFrom - from);
    // TEMP hack, why wouldn't we have rowCount ?
    const endOffset = Math.min(
      to - from,
      to,
      clientTo - from,
      this.rowCount ?? to,
    );
    return this.internalData.slice(startOffset, endOffset);
  }

  clear() {
    log.debug?.("clear");
    this.internalData.length = 0;
    this.rowsWithinRange = 0;
    this.setRowCount(0);
  }

  // used only for debugging
  getCurrentDataRange() {
    const rows = this.internalData;
    const len = rows.length;
    let [firstRow] = this.internalData;
    let lastRow = this.internalData[len - 1];
    if (firstRow && lastRow) {
      return [firstRow.rowIndex, lastRow.rowIndex];
    } else {
      for (let i = 0; i < len; i++) {
        if (rows[i] !== undefined) {
          firstRow = rows[i];
          break;
        }
      }
      for (let i = len - 1; i >= 0; i--) {
        if (rows[i] !== undefined) {
          lastRow = rows[i];
          break;
        }
      }
      if (firstRow && lastRow) {
        return [firstRow.rowIndex, lastRow.rowIndex];
      } else {
        return [-1, -1];
      }
    }
  }
}
