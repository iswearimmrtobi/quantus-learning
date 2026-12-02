import type { EditorElement } from '@quantus/circuit/model';
import type { Answer, Check, ChoiceOption, GivenValue, ModelOption, OwnAnswer, Verdict, Worksheet } from './model';
import type { DrawnCircuit } from './draw';
import type { StationState } from './state';

/** The answer a station starts with: nothing typed or chosen. */
export function emptyAnswer(check: Check): Answer {
  switch (check.type) {
    case 'value':
    case 'model':
    case 'equation':
      return '';
    case 'given':
    case 'asked':
      // One empty line to start.
      return [''];
    case 'draw':
      return check.start ?? { elements: [], frames: [] };
    case 'own':
      return { part: '', quantity: 'current', value: '' };
    case 'assign':
    case 'tendency':
    case 'table':
    case 'balance':
      return {};
    case 'choice':
      return [];
    case 'reduce':
      return { steps: [] };
    case 'signs':
      return {};
    case 'sketch': {
      // Every point starts in the middle of the y-axis.
      const middle = String(Number(((check.plot.y.min + check.plot.y.max) / 2).toPrecision(6)));
      return Object.fromEntries(check.xs.map((_, k) => [k, middle]));
    }
    case 'component':
      return '';
    case 'order':
      return check.start;
    case 'build':
      return check.start;
    case 'arrows':
    case 'junctions':
    case 'loops':
    case 'fault':
      // The marks on the figure are the answer.
      return '';
  }
}

/**
 * `saved` if it is an answer of the kind `check` takes, else the empty one: a station asked another
 * way on another level (A5 chips, then typed lines) starts afresh.
 */
export function answerFor(check: Check, saved: Answer | null | undefined): Answer {
  const empty = emptyAnswer(check);
  if (saved === null || saved === undefined) return empty;
  return typeof saved === typeof empty && Array.isArray(saved) === Array.isArray(empty) ? saved : empty;
}

/** Whether `answer` is complete enough to be checked. */
export function ready(check: Check, answer: Answer): boolean {
  switch (check.type) {
    case 'value':
    case 'model':
    case 'equation':
      return typeof answer === 'string' && answer.trim() !== '';
    case 'own': {
      const own = answer as OwnAnswer;
      return own.part !== '' && own.value.trim() !== '';
    }
    case 'assign':
      return check.items.every((_, index) => (answer as Record<string, string>)[index]);
    case 'draw':
      return (answer as DrawnCircuit).elements?.some((e) => e.kind !== 'wire') ?? false;
    case 'given':
    case 'asked':
      return Array.isArray(answer) && answer.some((line) => typeof line === 'string' && line.trim() !== '');
    case 'choice':
      return (answer as string[]).length > 0;
    case 'tendency':
      return check.quantities.every((q) => (answer as Record<string, string>)[q.id]);
    case 'signs':
      return Object.keys(answer as Record<string, string>).length > 0;
    case 'reduce':
      return (answer as { steps?: unknown[] }).steps !== undefined && ((answer as { steps: unknown[] }).steps.length > 0);
    case 'table':
      return tableKeys(check).every((key) => (answer as Record<string, string>)[key]?.trim());
    case 'balance':
      return BALANCE.every((key) => (answer as Record<string, string>)[key]?.trim());
    case 'arrows':
    case 'junctions':
    case 'loops':
      return true;
    case 'fault':
      return !!(answer as { tapped?: string }).tapped;
    case 'component':
      return typeof answer === 'string' && answer !== '';
    case 'sketch':
      return check.xs.every((_, k) => (answer as Record<string, string>)[k] !== undefined);
    case 'order':
    case 'build':
      return Array.isArray(answer) && answer.length > 0;
  }
}

/**
 * A21: the component chosen meets the requirement, and with `best` is the best of those that do;
 * else why not.
 */
export function checkComponent(check: Check & { type: 'component' }, chosen: string): Verdict {
  const option = check.options.find((o) => o.id === chosen);
  if (!option) return { kind: 'wrong' };
  // A rating that meets the need to the last digit meets it.
  const low = (value: number) => check.min !== undefined && value < check.min * (1 - 1e-9);
  const high = (value: number) => check.max !== undefined && value > check.max * (1 + 1e-9);
  const fits = (value: number) => !low(value) && !high(value);
  if (low(option.value)) return { kind: 'component', why: check.why.low };
  if (high(option.value)) return { kind: 'component', why: check.why.high };
  const values = check.options.map((o) => o.value).filter(fits);
  const best = check.best === 'smallest' ? Math.min(...values) : check.best === 'largest' ? Math.max(...values) : option.value;
  if (option.value !== best) return { kind: 'component', why: check.why.best ?? check.why.high };
  return { kind: 'right' };
}

/** A21: the option the check wants: the best of those that meet the requirement, or the first that does. */
export function rightComponent(check: Check & { type: 'component' }) {
  return check.options.find((o) => checkComponent(check, o.id).kind === 'right') ?? null;
}

/**
 * A23: the steps in order, where a pair in `free` may stand either way round: right, or the steps
 * not in their place, by id. A step is out of place if one that belongs before it stands after it.
 */
export function checkOrder(check: Check & { type: 'order' }, answer: string[]): Verdict {
  const free = (a: string, b: string) => (check.free ?? []).some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const place = new Map(answer.map((id, k) => [id, k]));
  const wrong = new Set<string>();
  check.steps.forEach((first, i) =>
    check.steps.slice(i + 1).forEach((later) => {
      if (free(first.id, later.id)) return;
      if ((place.get(first.id) ?? -1) > (place.get(later.id) ?? -1)) wrong.add(later.id).add(first.id);
    }),
  );
  return wrong.size ? { kind: 'some', wrong: answer.filter((id) => wrong.has(id)) } : { kind: 'right' };
}

/**
 * A15: the first part the task gave that the circuit built has lost or changed (in its values; it
 * may be moved or turned), or null.
 */
export function givenChanged(start: EditorElement[], built: EditorElement[]): string | null {
  const VALUES = ['kind', 'r', 'u', 'i', 'internalResistance', 'internalConductance', 'p', 'material', 'length', 'area', 'temp', 'rOverride'] as const;
  for (const given of start) {
    if (given.kind === 'wire') continue;
    const now = built.find((e) => e.id === given.id);
    if (!now || VALUES.some((key) => (now[key] ?? '') !== (given[key] ?? ''))) return given.id;
  }
  return null;
}

/** A20: which sketched points lie off the curve, by index, given the curve's values at the same x. */
export function sketchWrong(ys: number[], curve: number[], tolerance: number, span: number): string[] {
  return ys.flatMap((y, k) => (Number.isFinite(curve[k]) && Math.abs(y - curve[k]) <= tolerance * span ? [] : [String(k)]));
}

/** A12: the cells of a table, `part:quantity`, row by row. */
export const tableKeys = (check: Check & { type: 'table' }) => check.rows.flatMap((row) => check.quantities.map((q) => `${row.part}:${q}`));

/** A13: the two sums asked. */
export const BALANCE = ['generated', 'consumed'] as const;

/** All cells right, or which are not with what their checks said. */
export function cellsVerdict(cells: Record<string, Verdict>): Verdict {
  if (Object.values(cells).some((v) => v.kind === 'waiting')) return { kind: 'waiting' };
  const wrong = Object.fromEntries(Object.entries(cells).filter(([, v]) => v.kind !== 'right'));
  return Object.keys(wrong).length ? { kind: 'cells', cells: wrong } : { kind: 'right' };
}

/** A1: the model chosen is the right one, or why not. */
export function checkModel(options: ModelOption[], chosen: string): Verdict {
  const option = options.find((o) => o.id === chosen);
  if (option?.right) return { kind: 'right' };
  return { kind: 'explained', why: option?.why ? [option.why] : [], missing: false };
}

/**
 * What the placeholder frames hold now, by frame id: the right model once the station is done,
 * else the one last checked; nothing before.
 */
export function chosenModels(worksheet: Worksheet, states: Record<string, StationState>): Map<string, ModelOption> {
  const chosen = new Map<string, ModelOption>();
  const stations = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) => [s, ...(s.instead ? [s.instead] : [])]);
  for (const station of stations) {
    if (station.check.type !== 'model') continue;
    const state = states[station.id];
    const done = state?.solved || state?.solutionShown;
    const option = station.check.options.find((o) => (done ? o.right : o.id === state?.answer));
    if (option) chosen.set(station.check.frame, option);
  }
  return chosen;
}

/** The circuit as the figure shows it once the right model is in every placeholder frame. */
export const withRightModels = (worksheet: Worksheet) => [
  ...worksheet.circuit,
  ...[...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].flatMap((s) => (s.check.type === 'model' ? s.check.options.find((o) => o.right)!.elements : [])),
];

/** A5: every value went to a symbol it may go to; else which did not, by index. */
export function checkAssign(items: GivenValue[], answer: Record<string, string>): Verdict {
  const wrong = items.flatMap((item, index) => (item.answers.includes(answer[index]) ? [] : [String(index)]));
  return wrong.length ? { kind: 'some', wrong } : { kind: 'right' };
}

/** A6: the options chosen are the right ones; else why the wrong ones are not, and whether one is missing. */
export function checkChoice(options: ChoiceOption[], chosen: string[]): Verdict {
  const wrong = options.filter((o) => !o.right && chosen.includes(o.id));
  const missing = options.some((o) => o.right && !chosen.includes(o.id));
  if (!wrong.length && !missing) return { kind: 'right' };
  return { kind: 'explained', why: wrong.flatMap((o) => (o.why ? [o.why] : [])), missing: missing && !wrong.length };
}

/** A choice per item against the right ones: right, or which items are wrong. */
export function checkItems(right: Record<string, string>, answer: Record<string, string>): Verdict {
  const wrong = Object.keys(right).filter((key) => answer[key] !== right[key]);
  return wrong.length ? { kind: 'some', wrong } : { kind: 'right' };
}

/** The changes a station makes to the circuit, which the figure can show once it is done. */
export const changesOf = (check: Check) => (check.type === 'tendency' || check.type === 'value' ? (check.changes ?? null) : null);
