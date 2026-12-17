/** The most groups a class set has. */
export const MAX_GROUPS = 30;

/** The label of the `index`th group: A … Z, then AA, AB … */
export function groupLabel(index: number): string {
  const letter = (k: number) => String.fromCharCode(65 + k);
  return index < 26 ? letter(index) : letter(Math.floor(index / 26) - 1) + letter(index % 26);
}

/**
 * A class set: `count` groups (2 to `MAX_GROUPS`), each with its label and a seed drawn from
 * `seed` as `<seed>-<label>`, so the same seed always gives the same set and each group's link
 * shows where it belongs.
 */
export function classSeeds(seed: string, count: number): { group: string; seed: string }[] {
  const n = Math.max(2, Math.min(MAX_GROUPS, Math.floor(count) || 2));
  return Array.from({ length: n }, (_, index) => ({ group: groupLabel(index), seed: `${seed}-${groupLabel(index)}` }));
}
