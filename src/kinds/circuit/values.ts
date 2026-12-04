import type { Point } from '@quantus/schematic/geometry';
import type { Change, SourceQuantity, ValueCheck } from '../../worksheet/model';
import type { Context } from '../context';
import type { Expected } from '../core/numbers';
import type { ValueSource } from '../core/value';
import { changed, equivalentOf, solveChanged, sourceOf, valueOf } from './solve';

/** The values a circuit figure works out for a value station: a part's quantity, a resistance seen from a source, an equivalent source. */

type PartCheck = ValueCheck & { part: string };
type BetweenCheck = ValueCheck & { between: string };
type SourceCheck = ValueCheck & { source: SourceQuantity; at: [Point, Point]; network: string[] };

/** The circuit the check is asked of: with its changes made. */
const circuitOf = (wanted: ValueCheck, context: Context) => (wanted.changes ? changed(context.elements, wanted.changes) : context.elements);

/** The changes renamed. */
const renamedChanges = (wanted: ValueCheck, to: (id: string) => string): { changes?: Change[] } =>
  wanted.changes ? { changes: wanted.changes.map((c) => ({ ...c, part: to(c.part) })) } : {};

/** A source of the circuit: in an exam its value too as the learner's own wrong earlier results make the circuit. */
function circuitSource(source: Omit<ValueSource, 'carried'>): ValueSource {
  return {
    ...source,
    async carried(wanted, context) {
      const carried = context.carried;
      if (!carried) return null;
      return source.expected(wanted, { ...context, elements: changed(context.elements, carried.changes), solution: await solveChanged(context.elements, carried.changes) });
    },
  };
}

/** The equivalent source of the parts `network` between the points `at`, with the load taken off. */
const equivalentSource = circuitSource({
  has: (wanted) => wanted.source !== undefined,
  async expected(wanted, context): Promise<Expected | null> {
    const check = wanted as SourceCheck;
    const elements = circuitOf(check, context).filter((e) => check.network.includes(e.id));
    const value = (await sourceOf(elements, check.at))?.[check.source];
    return value?.result ? value : null;
  },
  rename(wanted, to, at) {
    const check = wanted as SourceCheck;
    return { ...check, network: check.network.map(to), at: [at(check.at[0]), at(check.at[1])], ...renamedChanges(check, to) };
  },
});

/** The resistance the rest of the circuit has between the terminals of the source `between`. */
const betweenSource = circuitSource({
  has: (wanted) => wanted.between !== undefined,
  async expected(wanted, context) {
    const resistance = (await equivalentOf(circuitOf(wanted, context), (wanted as BetweenCheck).between))?.resistance;
    return resistance?.result ? resistance : null;
  },
  rename: (wanted, to) => ({ ...wanted, between: to((wanted as BetweenCheck).between), ...renamedChanges(wanted, to) }) as ValueCheck,
});

/** A part's quantity, `times` over (both cores of a cable). */
const partSource = circuitSource({
  has: (wanted) => wanted.part !== undefined,
  async expected(wanted, context) {
    const check = wanted as PartCheck;
    const solution = check.changes ? await solveChanged(context.elements, check.changes) : context.solution;
    const value = valueOf(solution, check.part, check.quantity!);
    if (!value?.result) return null;
    if (!check.times) return value;
    const times = check.times;
    return { result: `${times}\\cdot\\left(${value.result}\\right)`, value: value.value && String(Number(value.value) * times), unit: value.unit };
  },
  rename: (wanted, to) => ({ ...wanted, part: to((wanted as PartCheck).part), ...renamedChanges(wanted, to) }) as ValueCheck,
});

export const CIRCUIT_VALUE_SOURCES: ValueSource[] = [equivalentSource, betweenSource, partSource];
