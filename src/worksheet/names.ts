import type { StationState } from './state';
import type { Worksheet } from './model';

/**
 * The learner's names for quantities (design/exercise-types.md § C Names): a name typed in A5 or
 * A28 is used from then on wherever a text writes `\sym{key}`. They are kept in the right verdict
 * of the station that took them, so the sheet's progress keeps them too.
 */

/** The names the figure gives, by key: the symbols of Gegeben (A5) and Gesucht (A28). */
export function figureNames(worksheet: Worksheet): Record<string, string> {
  const names: Record<string, string> = {};
  for (const station of [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further]) {
    const check = station.check;
    const named = check.type === 'assign' ? check.symbols : check.type === 'asked' ? check.quantities : [];
    for (const { id, symbol } of named) names[id] ??= symbol;
  }
  return names;
}

/** The names the learner gave in the stations solved, by key; a later station's win. */
export function learnerNames(states: Record<string, StationState>): Record<string, string> {
  const names: Record<string, string> = {};
  for (const state of Object.values(states)) if (state.solved && state.verdict?.kind === 'right') Object.assign(names, state.verdict.names);
  return names;
}

/** `text` with each `\sym{key}` written as its name, braced so it holds an index of its own. */
export const withNames = (text: string, names: Record<string, string>) => text.replace(/\\sym\{(\w+)\}/g, (_, key: string) => `{${names[key] ?? key}}`);
