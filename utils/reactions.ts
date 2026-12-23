export type Change = { id: number; like: boolean | null };
type Swipe = { id: number; like: boolean };

// Replaying an in-flight write over a poll that already saw it is safe.
export function overlay(history: Swipe[], changes: Change[]) {
  if (!changes.length) return history;
  const result = new Map(history.map((h) => [h.id, h]));
  for (const { id, like } of changes) {
    if (like === null) result.delete(id);
    else result.set(id, { id, like });
  }
  return Array.from(result.values());
}

export class ReactionQueue {
  private entries: { change: Change; done: boolean; match?: () => void }[] = [];
  private tail = Promise.resolve();
  private sync: () => void;
  private fail: (e: unknown) => void;
  constructor(sync: () => void, fail: (e: unknown) => void) {
    this.sync = sync;
    this.fail = fail;
  }
  enqueue(change: Change, write: () => Promise<undefined | (() => void)>) {
    const entry: (typeof this.entries)[number] = { change, done: false };
    this.entries.push(entry);
    this.tail = this.tail.then(async () => {
      try {
        entry.match = await write();
      } catch (e) {
        this.fail(e);
      }
      entry.done = true;
      if (entry.match || this.entries.at(-1) === entry) this.sync();
    });
  }
  // Only retire writes completed BEFORE this snapshot was requested.
  snapshot() {
    const done = new Set(this.entries.filter((e) => e.done));
    return (history: Swipe[]) => {
      const confirmed = this.entries.filter((e) => done.has(e));
      this.entries = this.entries.filter((e) => !done.has(e));
      return {
        history: overlay(
          history,
          this.entries.map((e) => e.change),
        ),
        notify: () => confirmed.forEach((e) => e.match?.()),
      };
    };
  }
}
