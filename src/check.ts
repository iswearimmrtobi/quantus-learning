import { api, ApiError, type CircuitValue, type Kirchhoff, type LearnerResult } from '@quantus/api';
import { GRID, terminals, toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import type { Localized } from './texts';
import { BALANCE, cellsVerdict, checkAssign, checkChoice, checkComponent, checkItems, checkModel, checkOrder, givenChanged, rightComponent, sketchWrong, tableKeys } from './worksheet/answers';
import { equationRequest, equationVerdict } from './worksheet/equations';
import { isReduced, networkOf, replay, type Reduction } from './worksheet/reduce';
import { checkArrows, checkJunctions, checkLoops, checkSigns, toLearnerRequest, type Drawing } from './worksheet/drawing';
import { invoke } from '@tauri-apps/api/core';
import { framedCircuits, judgeDrawing, type Comparison, type DrawnCircuit, type DrawProblem, type ValueField } from './worksheet/draw';
import { filled, judgeAsked, judgeGiven, letterOf, plainName, splitLine, type SplitLine } from './worksheet/lines';
import type { Answer, Change, Check, OwnAnswer, Quantity, Reading, Requirement, SourceQuantity, Tendency, TypedValue, ValueCheck, Verdict } from './worksheet/model';
import type { Point } from '@quantus/schematic/geometry';
import type { Carried } from './exam/carried';

/** What a value is checked against: the circuit as the figure shows it, and its solution. */
export interface Context {
  elements: EditorElement[];
  solution: Kirchhoff | null;
  /** The worksheet's other value stations, to notice an answer that belongs to one of them. */
  others?: { title: Localized; check: ValueCheck }[];
  /** The marks on the figure, the learner's with the engine's for what they are not asked to draw. */
  drawing?: Drawing;
  /** The learner's names for quantities, as the figure's (`U_0` → `U_q`), for equations. */
  aliases?: Record<string, string>;
  /**
   * In an exam: the circuit as the learner's own earlier results make it (Folgefehler), and the
   * parts they come from. A value right there counts.
   */
  carried?: Carried | null;
}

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
export function ruleOf(wanted: Check & { type: 'signs' }, learner: LearnerResult | null | undefined) {
  if (!learner) return null;
  const rule = wanted.rule === 'loop' ? learner.loops[wanted.index] : learner.junctions.filter((j) => !j.dropped)[wanted.index];
  return rule && rule.terms.length ? rule : null;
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

/** What `wanted` asks for, as the engine has it: a LaTeX result, and the number and unit if known. */
export async function expectedOf(wanted: ValueCheck, context: Context): Promise<Pick<CircuitValue, 'result' | 'value' | 'unit'> | null> {
  if (wanted.expected !== undefined) {
    const value = await api.evaluate(wanted.expected);
    return { result: wanted.expected, value: value.value, unit: value.unit };
  }
  if (wanted.source !== undefined) {
    const elements = (wanted.changes ? changed(context.elements, wanted.changes) : context.elements).filter((e) => wanted.network.includes(e.id));
    const value = (await sourceOf(elements, wanted.at))?.[wanted.source as SourceQuantity];
    return value?.result ? value : null;
  }
  if (wanted.between !== undefined) {
    const elements = wanted.changes ? changed(context.elements, wanted.changes) : context.elements;
    const resistance = (await equivalentOf(elements, wanted.between))?.resistance;
    return resistance?.result ? resistance : null;
  }
  const solution = wanted.changes ? await solveChanged(context.elements, wanted.changes) : context.solution;
  const value = valueOf(solution, wanted.part, wanted.quantity);
  if (!value?.result) return null;
  if (!wanted.times) return value;
  const times = wanted.times;
  return { result: `${times}\\cdot\\left(${value.result}\\right)`, value: value.value && String(Number(value.value) * times), unit: value.unit };
}

/**
 * A value as the solution shows it: four significant digits, with the decimal comma in German,
 * LaTeX; the exact result where there is no number.
 */
export function rounded(value: Pick<CircuitValue, 'result' | 'value' | 'unit'> | null, language: string): string | null {
  if (!value?.value || !value.unit) return value?.result ?? null;
  const number = Number(Number(value.value).toPrecision(4)).toLocaleString(language === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 6 });
  // Quantus names units in Unicode: kΩ, µA.
  // A plain number has the unit 1, which is not written.
  if (value.unit === '1') return number.replace(',', '{,}');
  const unit = value.unit.replace(/Ω/g, '\\Omega ').replace(/[µμ]/g, '\\mu ');
  return `${number.replace(',', '{,}')}\\,\\mathrm{${unit}}`;
}

/** An answer as learners type it, made readable for Quantus: `0,05` and `3e-3`. */
export const normalized = (answer: string) =>
  answer
    .trim()
    // Quantus writes a decimal comma `0{,}05`.
    .replace(/(\d),(\d)/g, '$1{,}$2')
    .replace(/(\d)[eE]([+-]?\d+)/g, '$1\\cdot 10^{$2}');

/** An amount of money as a plain number of euros: `12,50 €` as `12,50`, `35 ct` as `\frac{35}{100}`. */
export function euros(answer: string): string {
  const match = /^\s*(.*?)\s*(€|eur|euros?|ct|cents?)?\s*$/i.exec(answer);
  if (!match) return answer;
  const [, amount, unit = ''] = match;
  return /^(ct|cents?)$/i.test(unit) ? `\\frac{${amount}}{100}` : amount;
}

/** The number an answer starts with, and how many significant digits it was given to. */
export function leadingNumber(answer: string): { value: number; digits: number } | null {
  const match = /^\s*[+-]?(\d*)(?:[.,](\d+))?(?:[eE]([+-]?\d+))?/.exec(answer);
  if (!match || !(match[1] || match[2])) return null;
  const [, whole = '', fraction = '', exponent = '0'] = match;
  let digits = (whole + fraction).replace(/^0+/, '');
  // Without a fraction, trailing zeros of a whole number do not count: 70 is one digit.
  if (!fraction) digits = digits.replace(/0+$/, '');
  return { value: Number(`${whole || '0'}.${fraction || '0'}e${exponent}`), digits: Math.max(1, digits.length) };
}

const significant = (x: number, digits: number) => Number(x.toPrecision(digits));

/**
 * Checks `answer` (a number with a unit) against what `wanted` asks for. Quantus divides the two:
 * a right answer leaves a plain number close to 1, whatever prefixes the units carry. A wrong one
 * gets the likeliest diagnosis: no unit, the wrong quantity, the sign, a prefix, rounding, or the
 * value of another station.
 */
export async function check(answer: string, wanted: ValueCheck, context: Context): Promise<Verdict> {
  const typed = answer;
  answer = normalized(wanted.currency ? euros(answer) : answer);
  const expected = await expectedOf(wanted, context);
  if (!expected?.result) return { kind: 'waiting' };
  let given;
  try {
    given = await api.evaluate(answer);
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
  }
  const ratioTo = async (other: string) => {
    const ratio = await api.evaluate(`\\frac{${answer}}{${other}}`);
    // A plain number has the dimension `one`; anything else is another quantity.
    return ratio.dimension === 'one' ? Number(ratio.value) : null;
  };
  const ratio = await ratioTo(expected.result);
  if (ratio === null) return { kind: given.dimension === 'one' ? 'noUnit' : 'dimension' };

  const near = (r: number) => (wanted.factor ? r >= 1 / wanted.factor && r <= wanted.factor : Math.abs(r - 1) <= (wanted.tolerance ?? 0.01));
  const size = Math.abs(ratio);
  const unitAsked = async () => !!wanted.unit && (await api.evaluate(`1\\,${normalized(wanted.unit)}`)).unit !== given.unit;
  if (near(size)) {
    if (wanted.signed && ratio < 0) return { kind: 'sign' };
    if (await unitAsked()) return { kind: 'unitAsked', unit: wanted.unit! };
    return { kind: 'right' };
  }
  // Worked out right from the learner's own wrong result of an earlier part, it counts.
  const carried = context.carried;
  if (carried && wanted.expected === undefined) {
    const own = await expectedOf(wanted, { ...context, elements: changed(context.elements, carried.changes), solution: await solveChanged(context.elements, carried.changes) });
    const r = own?.result ? await ratioTo(own.result) : null;
    if (r !== null && near(Math.abs(r)) && !(wanted.signed && r < 0) && !(await unitAsked())) return { kind: 'right', carried: carried.from };
  }
  for (const other of context.others ?? []) {
    // The same quantity asked again is no mix-up; the value before a change asked for is.
    const same = other.check.part === wanted.part && other.check.quantity === wanted.quantity && !other.check.changes === !wanted.changes;
    if (other.check === wanted || same) continue;
    const value = await expectedOf(other.check, context);
    const r = value?.result ? await ratioTo(value.result) : null;
    if (r !== null && Math.abs(Math.abs(r) - 1) <= (other.check.tolerance ?? 0.01)) return { kind: 'swapped', with: other.title };
  }
  if (near(size / 1000) || near(size * 1000)) return { kind: 'prefix' };
  const number = leadingNumber(typed);
  if (number && number.value !== 0 && significant(Math.abs(number.value) / size, number.digits) === Math.abs(number.value)) return { kind: 'rounded' };
  return { kind: 'wrong' };
}

/** The value fields of the A27 editor by kind, each with its unit. */
const FIELD_UNITS: Partial<Record<EditorElement['kind'], [ValueField, string][]>> = {
  resistor: [
    ['r', '\\Omega'],
    ['ratedU', '\\mathrm{V}'],
    ['ratedP', '\\mathrm{W}'],
  ],
  voltageSource: [['u', '\\mathrm{V}']],
  currentSource: [['i', '\\mathrm{A}']],
};

/** Whether `value` fits a field of `unit`: in that unit, or a plain number taken in it. */
async function fits(value: string, unit: string): Promise<boolean> {
  const inUnit = await api.evaluate(`\\frac{${value}}{1\\,${unit}}`);
  if (inUnit.dimension === 'one') return true;
  return (await api.evaluate(value)).dimension === 'one';
}

/**
 * A27: what keeps a part's values from being read, said so a learner can mend it: a rating with
 * only one of its two values, or a value in a field of another unit (a power as a resistance),
 * with the field it belongs in. A value the engine cannot read at all is left to the comparison.
 */
export async function fieldProblem(elements: EditorElement[]): Promise<DrawProblem | null> {
  for (const e of elements) {
    const fields = FIELD_UNITS[e.kind];
    if (!fields) continue;
    for (const [field, unit] of fields) {
      const value = e[field]?.trim();
      if (!value) continue;
      try {
        if (await fits(value, unit)) continue;
        const into = (await Promise.all(fields.map(async ([other, u]) => (other !== field && (await fits(value, u)) ? other : null)))).find((f) => f !== null) ?? undefined;
        return { kind: 'field', part: e.id, value, field, ...(into ? { into } : {}) };
      } catch {
        continue;
      }
    }
    if (e.kind === 'resistor' && !e.ratedU?.trim() !== !e.ratedP?.trim()) return { kind: 'rating', part: e.id, missing: e.ratedU?.trim() ? 'ratedP' : 'ratedU' };
  }
  return null;
}

/** A27: the circuit drawn compared with the worksheet's by Quantus, then its frames and names judged. */
export async function checkDrawing(wanted: Check & { type: 'draw' }, drawn: DrawnCircuit): Promise<Verdict> {
  try {
    const problem = await fieldProblem(drawn.elements);
    if (problem) return { kind: 'drawing', problem };
    const points = (wanted.points ?? []).map((p) => ({ x: p.x / GRID, y: p.y / GRID }));
    const compare = (reference: EditorElement[], learner: EditorElement[], open: string[]) =>
      invoke<Comparison>('compare_circuits', { request: { reference: toKirchhoffRequest(reference).elements, learner: toKirchhoffRequest(learner).elements, points, open } });
    const comparison = await compare(wanted.circuit, drawn.elements, wanted.open ?? []);
    const verdict = judgeDrawing(wanted, drawn, comparison);
    if (verdict.kind !== 'drawing' || verdict.problem.kind !== 'frameMembers' || !comparison.mapping) return verdict;
    // The parts may pair another way that keeps the frames too.
    const framed = framedCircuits(wanted, drawn, comparison.mapping);
    const again = await compare(framed.reference, framed.learner, []);
    return again.mapping ? judgeDrawing(wanted, drawn, again) : verdict;
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : ((error as { error?: string }).error ?? String(error)) };
  }
}

/** A value of the text as the engine reads it: the English form, with a decimal point. */
const plainValue = (value: string | Localized) => (typeof value === 'string' ? value : value.en);

/**
 * A5 typed: each line's value (right of `=`) matched to a value of the text by the engine, in any
 * prefix (`10000\,\mathrm{mV}` is `10\,\mathrm{V}`); then the names judged (`judgeGiven`).
 */
export async function checkGiven(items: TypedValue[], typed: string[]): Promise<Verdict> {
  const lines: { k: number; split: SplitLine | null; values: number[] }[] = [];
  for (const { line, k } of filled(typed)) {
    let split = splitLine(line);
    const values: number[] = [];
    if (split) {
      const value = normalized(split.value);
      try {
        await api.evaluate(value);
        for (let i = 0; i < items.length; i++) {
          const ratio = await api.evaluate(`\\frac{${value}}{${plainValue(items[i].value)}}`);
          if (ratio.dimension === 'one' && Math.abs(Number(ratio.value) - 1) <= 1e-6) values.push(i);
        }
      } catch {
        split = null;
      }
    }
    lines.push({ k, split, values });
  }
  // Values the text gives twice (R_1 = R_2 = 47 Ω) go by name: the one the line names, else one
  // of the same letter no line names, else the first.
  const named = (i: number, name: string) => items[i].names.some((n) => plainName(n) === plainName(name));
  const taken = new Set(lines.flatMap(({ split, values }) => values.filter((i) => split && named(i, split.name))));
  const chosen = lines.map(({ k, split, values }) => {
    if (!split || !values.length) return { k, split, item: null };
    const item =
      values.find((i) => named(i, split.name)) ??
      values.find((i) => !taken.has(i) && items[i].names.some((n) => letterOf(n) === letterOf(split.name))) ??
      values[0];
    taken.add(item);
    return { k, split, item };
  });
  return judgeGiven(items, chosen);
}

/**
 * A7: how each quantity asked for changes, by its id: both circuits solved and compared by
 * magnitude. A part taken out carries nothing. Null while either has no solution.
 */
export async function tendencies(wanted: Check & { type: 'tendency' }, context: Context): Promise<Record<string, Tendency> | null> {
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

const ARROWS: Record<Tendency, string> = { up: '\\uparrow', down: '\\downarrow', same: '{=}' };

/** Checks a station's answer, whatever its kind. */
export async function checkStation(wanted: Check, answer: Answer, context: Context): Promise<Verdict> {
  switch (wanted.type) {
    case 'value':
      return check(answer as string, wanted, context);
    case 'own': {
      const own = answer as OwnAnswer;
      // A quantity of the learner's own choosing is not another station's.
      return check(own.value, { part: own.part, quantity: own.quantity }, { ...context, others: [] });
    }
    case 'model':
      return checkModel(wanted.options, answer as string);
    case 'assign':
      return checkAssign(wanted.items, answer as Record<string, string>);
    case 'choice':
      return checkChoice(wanted.options, answer as string[]);
    case 'given':
      return checkGiven(wanted.items, answer as string[]);
    case 'asked':
      return judgeAsked(wanted.quantities, answer as string[]);
    case 'draw':
      return checkDrawing(wanted, answer as DrawnCircuit);
    case 'tendency': {
      const right = await tendencies(wanted, context);
      return right ? checkItems(right, answer as Record<string, string>) : { kind: 'waiting' };
    }
    case 'arrows':
    case 'junctions':
    case 'loops': {
      const drawing = context.drawing;
      const learner = await learnerOf(context);
      if (!drawing || !learner) return { kind: 'waiting' };
      if (wanted.type === 'arrows') return checkArrows(wanted, drawing, learner, context.elements);
      return wanted.type === 'junctions' ? checkJunctions(drawing.junctions, learner) : checkLoops(drawing.loops, learner);
    }
    case 'signs': {
      const rule = ruleOf(wanted, await learnerOf(context));
      return rule ? checkSigns(rule.terms, answer as Record<string, string>) : { kind: 'waiting' };
    }
    case 'equation':
      return checkEquation(wanted, answer as string, context);
    case 'table':
      return checkTable(wanted, answer as Record<string, string>, context);
    case 'balance':
      return checkBalance(answer as Record<string, string>, context);
    case 'fault': {
      const tapped = (answer as Drawing).tapped;
      if (!tapped) return { kind: 'waiting' };
      return (await faultFits(tapped, wanted.readings, context.elements)) ? { kind: 'right' } : { kind: 'notFault' };
    }
    case 'reduce': {
      const { network, error } = replay(networkOf(context.elements, wanted.source), (answer as Reduction).steps);
      if (error) return { kind: 'step', ...error };
      return isReduced(network) ? { kind: 'right' } : { kind: 'notReduced' };
    }
    case 'build':
      return checkBuild(wanted, answer as EditorElement[]);
    case 'sketch': {
      const ys = wanted.xs.map((_, k) => Number((answer as Record<string, string>)[k]));
      const curve = await curveAt(wanted.plot.latex, wanted.xs);
      if (!curve) return { kind: 'waiting' };
      const wrong = sketchWrong(ys, curve, wanted.tolerance, wanted.plot.y.max - wanted.plot.y.min);
      return wrong.length ? { kind: 'some', wrong } : { kind: 'right' };
    }
    case 'component':
      return checkComponent(wanted, answer as string);
    case 'order':
      return checkOrder(wanted, answer as string[]);
  }
}

/** The values of the function `latex` of `x` at each of `xs`, as the analysis mode's table has them. */
export async function curveAt(latex: string, xs: number[]): Promise<number[] | null> {
  try {
    const values = [];
    for (const x of xs) {
      const table = await api.valueTable(latex, String(x), String(x), '1');
      values.push(table.rows[0]?.yValue ?? NaN);
    }
    return values;
  } catch {
    return null;
  }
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
 * A15: the circuit built, solved by Quantus: right if it keeps the parts the task gave and meets
 * every requirement; else the part lost, why it has no solution, or the requirements not met.
 */
export async function checkBuild(wanted: Check & { type: 'build' }, built: EditorElement[]): Promise<Verdict> {
  const lost = givenChanged(wanted.start, built);
  if (lost) return { kind: 'given', part: lost };
  let solution: Kirchhoff;
  try {
    solution = await api.solveKirchhoff(toKirchhoffRequest(built));
  } catch (error) {
    return { kind: 'unsolved', reason: error instanceof ApiError ? error.message : String(error) };
  }
  if (solution.error) return { kind: 'unsolved', reason: solution.error };
  const unmet = [];
  for (const requirement of wanted.requirements) if (!(await meets(requirement, solution))) unmet.push(requirement.text);
  return unmet.length ? { kind: 'build', unmet } : { kind: 'right' };
}

/** The letter of a quantity. */
const LETTER: Record<Quantity, string> = { current: 'I', voltage: 'U', power: 'P', resistance: 'R' };

/** A12: the cell `part:quantity` as a value check, titled `U_{R1}` for the mix-up diagnosis. */
const cellOf = (key: string) => {
  const [part, quantity] = key.split(':') as [string, Quantity];
  const symbol = `$${LETTER[quantity]}_{\\mathrm{${part}}}$`;
  return { title: { en: symbol, de: symbol }, check: { part, quantity } as ValueCheck };
};

/** A12: every cell checked as a value with its unit; a value of another cell is named. */
export async function checkTable(wanted: Check & { type: 'table' }, answer: Record<string, string>, context: Context): Promise<Verdict> {
  const keys = tableKeys(wanted);
  const cells = keys.map(cellOf);
  const found: Record<string, Verdict> = {};
  for (const [k, key] of keys.entries()) found[key] = await check(answer[key] ?? '', cells[k].check, { ...context, others: cells });
  return cellsVerdict(found);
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

export async function checkBalance(answer: Record<string, string>, context: Context): Promise<Verdict> {
  const ways = await balancesOf(context);
  if (!ways) return { kind: 'waiting' };
  let first: Verdict | null = null;
  for (const way of ways) {
    const cells: Record<string, Verdict> = {};
    for (const key of BALANCE) cells[key] = await check(answer[key] ?? '', { expected: way[key] }, { ...context, others: [] });
    const verdict = cellsVerdict(cells);
    if (verdict.kind === 'right') return verdict;
    first ??= verdict;
  }
  return first!;
}

/** A part replaced by an ideal wire between its terminals. */
export function bridged(element: EditorElement): Partial<EditorElement> {
  const { a, b } = terminals(element);
  return { kind: 'wire', r: undefined, x: a!.x, y: a!.y, x2: b!.x, y2: b!.y, rotation: 0 };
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

/** A9: the equation typed, checked by the engine against the rules in the learner's marks. */
export async function checkEquation(wanted: Check & { type: 'equation' }, typed: string, context: Context): Promise<Verdict> {
  const learner = wanted.rules?.length ? await learnerOf(context) : null;
  const request = equationRequest(wanted, typed, learner, context.drawing, context.elements, context.solution, context.aliases);
  if (!request) return { kind: 'waiting' };
  try {
    return equationVerdict(await api.checkEquation(request));
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : String(error) };
  }
}

/** A value as a learner types it: six significant digits and the unit, `2.5 A`, `4.7 kΩ`. */
export function typedValue(value: Pick<CircuitValue, 'result' | 'value' | 'unit'> | null): string | null {
  if (!value?.value) return null;
  const number = String(Number(Number(value.value).toPrecision(6)));
  return !value.unit || value.unit === '1' ? number : `${number} ${value.unit}`;
}

/**
 * The right answer of a station as the learner would enter it, for the test tools' "solve": the
 * value typed, the lines of Gegeben and Gesucht, the options and tendencies chosen. Null where the
 * answer is on the figure (arrows, junctions, loops) or there is no one answer to give.
 */
export async function rightAnswer(wanted: Check, context: Context, language: string): Promise<Answer | null> {
  const local = (value: string | Localized) => (typeof value === 'string' ? value : (value[language] ?? value.en));
  switch (wanted.type) {
    case 'value': {
      const expected = await expectedOf(wanted, context);
      if (wanted.currency) return rounded(expected, language)?.replace('{,}', ',') ?? null;
      if (!wanted.unit || !expected?.value) return typedValue(expected);
      // In the unit the station asks for: kWh, not J.
      const ratio = await api.evaluate(`\\frac{${expected.result}}{1\\,${normalized(wanted.unit)}}`);
      return `${Number(Number(ratio.value).toPrecision(6))} ${wanted.unit}`;
    }
    case 'model':
      return wanted.options.find((o) => o.right)?.id ?? null;
    case 'assign':
      return Object.fromEntries(wanted.items.map((item, index) => [index, item.answers[0]]));
    case 'given':
      return wanted.items.map((item) => `${item.names[0]} = ${local(item.value)}`);
    case 'asked':
      return wanted.quantities.map((q) => (q.names ?? [q.symbol])[0]);
    case 'choice':
      return wanted.options.filter((o) => o.right).map((o) => o.id);
    case 'tendency':
      return (await tendencies(wanted, context)) ?? null;
    case 'component':
      return rightComponent(wanted)?.id ?? null;
    case 'table': {
      const cells: Record<string, string> = {};
      for (const row of wanted.rows)
        for (const quantity of wanted.quantities) cells[`${row.part}:${quantity}`] = typedValue(await expectedOf({ part: row.part, quantity }, context)) ?? '';
      return cells;
    }
    case 'balance': {
      const way = (await balancesOf(context))?.[0];
      if (!way) return null;
      const typed = async (latex: string) => typedValue(await expectedOf({ expected: latex }, context)) ?? '';
      return { generated: await typed(way.generated), consumed: await typed(way.consumed) };
    }
    case 'build':
      return wanted.example;
    case 'order':
      return wanted.steps.map((step) => step.id);
    case 'equation': {
      const learner = wanted.rules?.length ? await learnerOf(context) : null;
      return equationRequest(wanted, '', learner, context.drawing, context.elements, context.solution, context.aliases)?.expected[0] ?? null;
    }
    default:
      return null;
  }
}

/** The value the solution of a station names, LaTeX, if it names one. */
export async function solutionValue(wanted: Check, answer: Answer | null, context: Context, language: string): Promise<string | null> {
  switch (wanted.type) {
    case 'value': {
      const value = rounded(await expectedOf(wanted, context), language);
      return value && wanted.currency ? `${value}\\,€` : value;
    }
    case 'own': {
      const own = answer as OwnAnswer | null;
      return own?.part ? rounded(await expectedOf({ part: own.part, quantity: own.quantity }, context), language) : null;
    }
    case 'assign':
      // Each value with the first symbol it may go to.
      return wanted.items.map((item) => `${typeof item.value === 'string' ? item.value : (item.value[language] ?? item.value.en)} \\to ${wanted.symbols.find((s) => s.id === item.answers[0])?.symbol ?? '?'}`).join(',\\quad ');
    case 'given':
      return wanted.items.map((item) => `${item.names[0]} = ${typeof item.value === 'string' ? item.value : (item.value[language] ?? item.value.en)}`).join(',\\quad ');
    case 'asked':
      return wanted.quantities.map((q) => `${q.symbol} = ?`).join(',\\quad ');
    case 'tendency': {
      const right = await tendencies(wanted, context);
      return right && wanted.quantities.map((q) => `${q.symbol}\\,${ARROWS[right[q.id]]}`).join(',\\quad ');
    }
    case 'signs':
      return ruleOf(wanted, await learnerOf(context))?.latex ?? null;
    case 'table': {
      const rows = [];
      for (const row of wanted.rows) {
        const cells = await Promise.all(wanted.quantities.map(async (quantity) => rounded(await expectedOf({ part: row.part, quantity }, context), language) ?? '?'));
        rows.push(`${row.symbol} & ${cells.join(' & ')}`);
      }
      const head = wanted.quantities.map((q) => LETTER[q]).join(' & ');
      return `\\begin{array}{l${'r'.repeat(wanted.quantities.length)}} & ${head} \\\\ \\hline ${rows.join(' \\\\ ')} \\end{array}`;
    }
    case 'reduce':
      return (await equivalentOf(context.elements, wanted.source))?.latex ?? null;
    case 'balance': {
      const ways = await balancesOf(context);
      return ways ? `\\sum P_{\\mathrm{gen}} = ${rounded((await expectedOf({ expected: ways[0].generated }, context)), language)} = \\sum P_{\\mathrm{cons}}` : null;
    }
    case 'component': {
      const right = rightComponent(wanted);
      return right ? right.label[language] ?? right.label.en : null;
    }
    case 'equation': {
      // The first equation that holds, in the learner's marks.
      const learner = wanted.rules?.length ? await learnerOf(context) : null;
      return equationRequest(wanted, '', learner, context.drawing, context.elements, context.solution, context.aliases)?.expected[0] ?? null;
    }
    default:
      return null;
  }
}
