import { api, type CircuitValue, type Kirchhoff, type LearnerResult } from '@quantus/api';
import { GRID, terminals, toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import type { Point } from '@quantus/schematic/geometry';
import { toLearnerRequest } from '../../worksheet/drawing';
import type { Change, Check, Quantity, Reading, Requirement, Tendency } from '../../worksheet/model';
import type { Context } from '../context';
import { normalized } from '../core/numbers';

/** The circuit worked out by the engine: changed, reduced, seen as a source, with the learner's rules. */

/** The rules in the learner's marks, the circuit solved anew with them. */
export async function learnerOf(context: Context): Promise<LearnerResult | null> {
  if (!context.drawing) return null;
  try {
    const solved = await api.solveKirchhoff({ ...toKirchhoffRequest(context.elements), learner: toLearnerRequest(context.drawing, context.elements) });
    return solved.learner ?? null;
  } catch {
    return null;
  }
}

/** A8: the terms of the rule a station asks the signs of, in the learner's marks. */
export function ruleOf(wanted: Check<'signs'>, learner: LearnerResult | null | undefined) {
  if (!learner) return null;
  const rule = wanted.rule === 'loop' ? learner.loops[wanted.index] : learner.junctions.filter((j) => !j.dropped)[wanted.index];
  return rule && rule.terms.length ? rule : null;
}

/** A part replaced by an ideal wire between its terminals. */
export function bridged(element: EditorElement): Partial<EditorElement> {
  const { a, b } = terminals(element);
  return { kind: 'wire', r: undefined, x: a!.x, y: a!.y, x2: b!.x, y2: b!.y, rotation: 0 };
}

/** `elements` with `changes` made. */
export const changed = (elements: EditorElement[], changes: Change[]): EditorElement[] =>
  elements.flatMap((element) => {
    const change = changes.find((c) => c.part === element.id);
    if (!change) return [element];
    if (change.remove) return [];
    return [{ ...element, ...(change.bridge ? bridged(element) : {}), ...change.set }];
  });

/** The solution of `elements` with `changes` made, or null if it has none. */
export async function solveChanged(elements: EditorElement[], changes: Change[]): Promise<Kirchhoff | null> {
  try {
    const solved = await api.solveKirchhoff(toKirchhoffRequest(changed(elements, changes)));
    return solved.error ? null : solved;
  } catch {
    return null;
  }
}

/** A part's quantity in a solution. */
export const valueOf = (solution: Kirchhoff | null, part: string, quantity: Quantity): CircuitValue | null =>
  solution?.elements.find((e) => e.id === part)?.[quantity] ?? null;

/** The engine's reduction of the network the source `source` feeds: its resistance and merges. */
export async function equivalentOf(elements: EditorElement[], source: string) {
  const feed = elements.find((e) => e.id === source);
  if (!feed) return null;
  const request = toKirchhoffRequest(elements.filter((e) => e.id !== source));
  const ends = toKirchhoffRequest([feed]).elements[0];
  try {
    const solved = await api.solveKirchhoff({ ...request, terminals: [ends.pa, ends.pb] });
    return solved.equivalent ?? null;
  } catch {
    return null;
  }
}

/** The equivalent source of `elements` between the points `at` (A, then B), as the engine has it. */
export async function sourceOf(elements: EditorElement[], at: [Point, Point]) {
  const grid = (p: Point) => ({ x: p.x / GRID, y: p.y / GRID });
  try {
    const solved = await api.solveKirchhoff({ ...toKirchhoffRequest(elements), terminals: [grid(at[0]), grid(at[1])] });
    return solved.source ?? null;
  } catch {
    return null;
  }
}

/**
 * A7: how each quantity asked for changes, by its id: both circuits solved and compared by
 * magnitude. A part taken out carries nothing. Null while either has no solution.
 */
export async function tendencies(wanted: Check<'tendency'>, context: Context): Promise<Record<string, Tendency> | null> {
  const after = await solveChanged(context.elements, wanted.changes);
  if (!context.solution || !after) return null;
  const found: Record<string, Tendency> = {};
  for (const q of wanted.quantities) {
    const value = valueOf(context.solution, q.part, q.quantity);
    const before = value?.result;
    if (!before) return null;
    const now = valueOf(after, q.part, q.quantity)?.result;
    if (!now) {
      found[q.id] = Number(value.value) === 0 ? 'same' : 'down';
      continue;
    }
    try {
      const relative = await api.evaluate(`\\frac{\\left|${now}\\right|-\\left|${before}\\right|}{\\left|${now}\\right|+\\left|${before}\\right|}`);
      const r = Number(relative.value);
      found[q.id] = r > 1e-9 ? 'up' : r < -1e-9 ? 'down' : 'same';
    } catch {
      // Zero before and after.
      found[q.id] = 'same';
    }
  }
  return found;
}

/** Whether the magnitude of `value` lies between `min` and `max` (LaTeX with units), either open. */
async function within(value: string, min: string | undefined, max: string | undefined): Promise<boolean> {
  const ratio = async (bound: string) => {
    const r = await api.evaluate(`\\frac{\\left|${value}\\right|}{${bound}}`);
    return r.dimension === 'one' ? Number(r.value) : NaN;
  };
  if (min !== undefined && !(Number(await ratio(min)) >= 1 - 1e-9)) return false;
  if (max !== undefined && !(Number(await ratio(max)) <= 1 + 1e-9)) return false;
  return true;
}

/** A15: whether a requirement holds in a solved circuit. */
export async function meets(requirement: Requirement, solution: Kirchhoff): Promise<boolean> {
  const value = valueOf(solution, requirement.part, requirement.quantity);
  return !!value?.result && (await within(value.result, requirement.min, requirement.max).catch(() => false));
}

/**
 * A13: the power the sources give, and the power the resistors take, as the engine's balance has
 * them. A source being charged counts either as giving negative power, or with the power taken.
 */
export async function balancesOf(context: Context): Promise<{ generated: string; consumed: string }[] | null> {
  const balance = context.solution?.powerBalance;
  if (!balance?.generated.result || !balance.consumed.result) return null;
  const net = { generated: balance.generated.result, consumed: balance.consumed.result };
  // Each source's power by its size, in watts: their sum and the net give what the delivering ones give.
  const inWatts = async (result: string | null | undefined) => (result ? Number((await api.evaluate(`\\frac{${result}}{1\\,\\mathrm{W}}`)).value) : NaN);
  let sizes = 0;
  for (const part of context.solution!.elements) {
    if (context.elements.find((e) => e.id === part.id)?.kind !== 'voltageSource') continue;
    sizes += Math.abs(await inWatts(part.power?.result));
  }
  const generated = await inWatts(balance.generated.result);
  const gross = (sizes + generated) / 2;
  if (!Number.isFinite(gross) || Math.abs(gross - generated) <= 1e-9 * Math.abs(gross)) return [net];
  const watts = `${normalized(gross.toPrecision(12))}\\,\\mathrm{W}`;
  return [net, { generated: watts, consumed: watts }];
}

/** A17: the faults a part can have: broken, bridged, or a source the wrong way round. */
export function faultsOf(element: EditorElement): Change[][] {
  const broken: Change[] = [{ part: element.id, remove: true }];
  switch (element.kind) {
    case 'resistor':
      return [broken, [{ part: element.id, set: bridged(element) }]];
    case 'voltageSource':
    case 'currentSource':
      return [[{ part: element.id, set: { rotation: (element.rotation + 2) % 4 } }], broken];
    default:
      return [broken];
  }
}

/** Whether a fault of `part` makes the circuit give every reading. */
export async function faultFits(part: string, readings: Reading[], elements: EditorElement[]): Promise<boolean> {
  const element = elements.find((e) => e.id === part);
  if (!element) return false;
  for (const changes of faultsOf(element)) {
    const after = await solveChanged(elements, changes);
    if (!after) continue;
    let fits = true;
    for (const reading of readings) {
      const value = valueOf(after, reading.part, reading.quantity);
      const measured = await api.evaluate(reading.value);
      if (!value?.result) {
        fits = Number(measured.value) === 0;
      } else {
        const ratio = await api.evaluate(`\\frac{\\left|${value.result}\\right|}{\\left|${reading.value}\\right|}`).catch(() => null);
        fits = ratio !== null && Math.abs(Number(ratio.value) - 1) <= 0.01;
        // Zero read, zero there.
        if (ratio === null) fits = Number(measured.value) === 0 && Number(value.value) === 0;
      }
      if (!fits) break;
    }
    if (fits) return true;
  }
  return false;
}
