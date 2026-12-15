/** A small least-recently-used cache: the oldest untouched entry goes first. */
export class Lru<T> {
  private readonly entries = new Map<string, T>();

  constructor(private readonly limit: number) {}

  /** `make` is handed the entry that has to go once the cache is full, to use again. */
  get(key: string, make: (spare?: T) => T): T {
    const hit = this.entries.get(key);
    if (hit !== undefined) {
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit;
    }
    const made = make(this.entries.size >= this.limit ? this.oldest() : undefined);
    this.entries.set(key, made);
    return made;
  }

  private oldest(): T | undefined {
    const key = this.entries.keys().next().value!;
    const entry = this.entries.get(key);
    this.entries.delete(key);
    return entry;
  }

  get size(): number {
    return this.entries.size;
  }
}
