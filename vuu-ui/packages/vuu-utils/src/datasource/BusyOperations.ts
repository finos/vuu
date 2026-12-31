/**
 * Counts the operations a data source is busy with. Operations may overlap:
 * the data source is busy from the start of the first until the end of the
 * last. `onChange` is called each time it starts or stops being busy.
 */
export class BusyOperations {
  #count = 0;
  #onChange: (busy: boolean) => void;

  constructor(onChange: (busy: boolean) => void) {
    this.#onChange = onChange;
  }

  get busy() {
    return this.#count > 0;
  }

  /**
   * Starts an operation. Returns the function that ends it, which ends it
   * once however often it is called.
   */
  begin(): () => void {
    let ended = false;
    this.#count += 1;
    if (this.#count === 1) {
      this.#onChange(true);
    }
    return () => {
      if (!ended) {
        ended = true;
        this.#count -= 1;
        if (this.#count === 0) {
          this.#onChange(false);
        }
      }
    };
  }

  /**
   * Busy until `operation` settles. Returns a promise that settles as
   * `operation` does.
   */
  track<T>(operation: Promise<T>): Promise<T> {
    return operation.finally(this.begin());
  }
}
