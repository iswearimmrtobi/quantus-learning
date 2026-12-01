import type { Answer, Check, ChoiceOption, GivenValue, ModelOption, OwnAnswer, Verdict, Worksheet } from './model';
import type { StationState } from './state';

/** The answer a station starts with: nothing typed or chosen. */
export function emptyAnswer(check: Check): Answer {
  switch (check.type) {
    case 'value':
    case 'model':
    case 'equation':
      return '';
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
    case 'arrows':
    case 'junctions':
    case 'loops':
    case 'fault':
      // The marks on the figure are the answer.
      return '';
  }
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
  }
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
