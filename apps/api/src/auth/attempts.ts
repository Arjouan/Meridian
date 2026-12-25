const LIMIT = 10;
const WINDOW = 15 * 60_000;

/**
 * Slows down password guessing: ten wrong passwords for an email address, then a pause. Kept in
 * memory, so it counts per API process and starts again when the API restarts.
 */
export class Attempts {
  private readonly tries = new Map<string, { count: number; until: number }>();

  /** Counts a try before the password is checked, so tries sent at the same time all count. */
  start(key: string, now = Date.now()) {
    for (const [other, { until }] of this.tries) if (until <= now) this.tries.delete(other);
    const entry = this.tries.get(key) ?? { count: 0, until: now + WINDOW };
    if (entry.count >= LIMIT) return false;
    entry.count += 1;
    this.tries.set(key, entry);
    return true;
  }

  succeed(key: string) {
    this.tries.delete(key);
  }
}
