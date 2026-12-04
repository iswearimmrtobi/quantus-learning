import type { StationState } from './state';
import { withRightModels } from './answers';
import { letterOf, plainName } from './lines';
import type { Named, Worksheet } from './model';

/**
 * The learner's names for quantities (design/exercise-types.md § C Names): a name typed in A5 or
 * A28 is used from then on wherever a text writes `\sym{key}`. They are kept in the right verdict
 * of the station that took them, so the sheet's progress keeps them too.
 */

/** The quantities of Gegeben (A5) and Gesucht (A28). */
const namedOf = (worksheet: Worksheet): Named[] =>
  [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap(({ check }) =>
    check.type === 'assign' ? check.symbols : check.type === 'asked' ? check.quantities : [],
  );

/** The names the figure gives, by key: the symbols of Gegeben (A5) and Gesucht (A28). */
export function figureNames(worksheet: Worksheet): Record<string, string> {
  const names: Record<string, string> = {};
  for (const { id, symbol } of namedOf(worksheet)) names[id] ??= symbol;
  return names;
}

/** The letter of a part's own value, by its kind: a resistor's resistance, a source's voltage or current. */
const OWN: Partial<Record<string, string>> = { resistor: 'R', voltageSource: 'U', currentSource: 'I' };

/**
 * The names the figure shows its parts under, by the sheet's part id: the learner's name of each
 * quantity that is a part's own value (`Named.part`, else the part of the quantity's id whose own
 * value has its letter, a model's part too), such as `R_i` for the inner resistance.
 */
export function partNames(worksheet: Worksheet, learner: Record<string, string>): Record<string, string> {
  const names: Record<string, string> = {};
  // The parts of the models too, which fill the frames once chosen.
  const parts = withRightModels(worksheet);
  for (const named of namedOf(worksheet)) {
    const name = learner[named.id];
    if (!name) continue;
    const part = named.part ?? (parts.some((e) => e.id === named.id && OWN[e.kind] === letterOf(named.symbol)) ? named.id : undefined);
    if (part) names[part] ??= name;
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

/**
 * What the learner's names stand for, as an equation's definitions take them: each name of theirs
 * that is not the figure's, as the figure's (`U_0` → `U_q`).
 */
export function aliases(figure: Record<string, string>, learner: Record<string, string>): Record<string, string> {
  const found: Record<string, string> = {};
  for (const [key, name] of Object.entries(learner)) if (figure[key] && plainName(figure[key]) !== plainName(name)) found[name] = figure[key];
  return found;
}
