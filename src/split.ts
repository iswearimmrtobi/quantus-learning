/** How wide the stations are beside the figure, as a share of the page's width, per subject. */
const STORE = 'quantus-learning.split';

export const SPLIT_MIN = 0.25;
export const SPLIT_MAX = 0.7;

export const clampSplit = (share: number) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, share));

function all(): Record<string, unknown> {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE) ?? '{}') as unknown;
    return stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The share the learner dragged the stations to in this subject; undefined keeps the default. */
export function loadSplit(subject: string): number | undefined {
  const share = all()[subject];
  return typeof share === 'number' && Number.isFinite(share) ? clampSplit(share) : undefined;
}

/** Remembers the share for this subject; undefined goes back to the default. */
export function saveSplit(subject: string, share: number | undefined) {
  try {
    const { [subject]: _old, ...rest } = all();
    localStorage.setItem(STORE, JSON.stringify(share === undefined ? rest : { ...rest, [subject]: clampSplit(share) }));
  } catch {
    // A full or blocked storage only costs the split next time.
  }
}
