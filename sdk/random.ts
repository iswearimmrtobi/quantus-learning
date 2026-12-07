/**
 * Seeded random numbers: the same seed draws the same task, so a link with `?seed=…` gives
 * everyone the same worksheet. Any string is a seed; it is hashed to 32 bits and drives a
 * mulberry32 generator, which is small, fast and good enough for drawing tasks.
 */
export class Random {
  private state: number;

  constructor(seed: string) {
    // FNV-1a over the seed's characters, then mixed once more so that close seeds drift apart.
    let hash = 0x811c9dc5;
    for (let k = 0; k < seed.length; k++) hash = Math.imul(hash ^ seed.charCodeAt(k), 0x01000193);
    this.state = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b) >>> 0;
  }

  /** A number in [0, 1). */
  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** A whole number from `low` to `high`, both included. */
  int(low: number, high: number): number {
    return low + Math.floor(this.next() * (high - low + 1));
  }

  /** One of `items`. */
  pick<T>(items: readonly T[]): T {
    if (!items.length) throw new Error('Nothing to pick from.');
    return items[Math.floor(this.next() * items.length)];
  }

  /** True with probability `p`. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** `items` in a random order, as a new list. */
  shuffle<T>(items: readonly T[]): T[] {
    const list = [...items];
    for (let k = list.length - 1; k > 0; k--) {
      const j = Math.floor(this.next() * (k + 1));
      [list[k], list[j]] = [list[j], list[k]];
    }
    return list;
  }
}

/** A seed for a new task: six characters of base 36. */
export const newSeed = () => Math.floor(Math.random() * 36 ** 6).toString(36);
