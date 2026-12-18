import { useState } from 'react';

/** The topics a learner marked read in the book, per pack: a local tick, no statistics. */
const STORE = 'quantus-learning.read';

function all(): Record<string, unknown> {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE) ?? '{}') as unknown;
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The topics of `pack` marked read. */
export function loadRead(pack: string): Set<string> {
  const read = all()[pack];
  return new Set(Array.isArray(read) ? read.filter((id): id is string => typeof id === 'string') : []);
}

/** Remembers the topics of `pack` marked read; none forgets the pack. */
export function saveRead(pack: string, read: Set<string>) {
  try {
    const { [pack]: _old, ...rest } = all();
    localStorage.setItem(STORE, JSON.stringify(read.size ? { ...rest, [pack]: [...read] } : rest));
  } catch {
    // A full or blocked storage only costs the ticks next time.
  }
}

/** The topics of `pack` marked read, and how to mark one read or not. */
export function useReadMarks(pack: string): [Set<string>, (topic: string, read: boolean) => void] {
  const [read, setRead] = useState(() => loadRead(pack));
  const mark = (topic: string, on: boolean) => {
    const next = new Set(loadRead(pack));
    if (on) next.add(topic);
    else next.delete(topic);
    saveRead(pack, next);
    setRead(next);
  };
  return [read, mark];
}
