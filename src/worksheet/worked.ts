import { invoke } from '@tauri-apps/api/core';
import type { Calculation, StepKind } from '@quantus/api';
import type { Expected } from '../kinds/core/numbers';
import { text } from '@sdk/text';
import type { Localized } from '../texts';
import type { Station, WorkingStep } from './model';
import { withNames } from './names';

/**
 * A station's Lösungsweg ("Show working"): its `working` worked out by the engine line by line,
 * the symbolic form, the values put in and the result, each as an equation of the quantity.
 */

/** One step of a line, LaTeX, with what the engine says it does. */
export interface WorkedStep {
  kind: StepKind | 'line';
  latex: string;
  explanation?: string;
}

/** A line of the working as shown: its note, its steps, and for a line worked out its exact result. */
export interface WorkedLine {
  note?: Localized;
  steps: WorkedStep[];
  result?: Expected;
  /** Why the engine could not work it out. */
  error?: string;
}

/** Whether the station has a working to show. */
export const hasWorking = (station: Station) => !!station.working?.length;

const SYM = /\\sym\{(\w+)\}/g;

/** The keys `\sym{…}` names in `latex`, each once, in order. */
const keysOf = (latex: string) => [...new Set([...latex.matchAll(SYM)].map((m) => m[1]!))];

/** The placeholder a quantity goes to the engine under: Quantus reads `\xi_{n}` as a plain letter, never a unit. */
const placeholder = (index: number) => `\\xi_{${index + 1}}`;

/** The units a prefix is put in front of, so 0,003333 A shows as 3,333 mA. */
const PREFIXED = new Set(['Ω', 'V', 'A', 'W']);
const PREFIXES: [number, string][] = [
  [1e6, 'M'],
  [1e3, 'k'],
  [1, ''],
  [1e-3, 'm'],
  [1e-6, '\\mu '],
];

/** A result as the working ends with it: four significant digits, with a prefix, the decimal comma in German. */
function shownValue(value: number, unit: string, unitLatex: string, language: string): string {
  let [number, prefix] = [value, ''];
  if (PREFIXED.has(unit) && value !== 0) {
    const [factor, p] = PREFIXES.find(([f]) => Math.abs(value) >= f * 0.9999995) ?? PREFIXES[PREFIXES.length - 1]!;
    [number, prefix] = [Number((value / factor).toPrecision(4)), p];
  }
  const digits = language === 'de' ? String(number).replace('.', '{,}') : String(number);
  const unitPart = prefix ? `\\mathrm{${prefix}${unit === 'Ω' ? '\\Omega' : unit}}` : unitLatex;
  return unitPart ? `${digits}\\,${unitPart}` : digits;
}

/** `latex` with every number of more than six digits cut to four significant ones, and whether one was. */
function short(latex: string, language: string): [string, boolean] {
  let cut = false;
  const comma = language === 'de' ? '{,}' : '.';
  const shortened = latex.replace(/\d+(?:\{,\}|\.)\d+/g, (number) => {
    const digits = number.replace(/\{,\}|\./, '').replace(/^0+/, '');
    if (digits.length <= 6) return number;
    cut = true;
    return String(Number(Number(number.replace('{,}', '.')).toPrecision(4))).replace('.', comma);
  });
  return [shortened, cut];
}

/** Euros, which Quantus does not know: a plain number to the cent. */
const EURO = '€';

/**
 * The result in `unit` (`kWh`, `MJ`, `km/h`), as the station asks for it, a plain number taken as
 * in that unit; a plain number in percent (`%`), or in euros (`€`) to the cent. Four significant digits, `≈` where that rounds.
 */
/** A unit as LaTeX: `kWh`, a unit over another (`km/h`) as a fraction. */
function unitLatex(unit: string): string {
  const [top, below] = unit.split('/');
  return below ? `\\frac{\\mathrm{${top}}}{\\mathrm{${below}}}` : `\\mathrm{${unit}}`;
}

async function inUnit(calculation: Calculation, unit: string, session: string, language: string): Promise<string> {
  const comma = (digits: string) => (language === 'de' ? digits.replace('.', '{,}') : digits);
  if (unit === '%') {
    const percent = Number(calculation.value) * 100;
    const four = Number(percent.toPrecision(4));
    return `${four === percent ? '=' : '\\approx'} ${comma(String(four))}\\,\\%`;
  }
  if (unit === EURO) {
    const cents = Number(calculation.value).toFixed(2);
    return `${Number(cents) === Number(calculation.value) ? '=' : '\\approx'} ${comma(cents)}\\,\\text{€}`;
  }
  const latex = unitLatex(unit);
  // A plain number is already in the unit; a quantity is divided by it.
  const ratio = calculation.dimension === 'one' ? calculation : await invoke<Calculation>('calc', { request: { latex: `\\frac{${calculation.result}}{1\\,${latex}}`, values: [], sessionId: session } });
  const number = Number(ratio.value);
  const four = Number(number.toPrecision(4));
  return `${four === number ? '=' : '\\approx'} ${comma(String(four))}\\,${latex}`;
}

let sessions = 0;

/**
 * `working` worked out, for a sheet whose quantities have `names` (the learner's and the
 * figure's, by key). The engine runs it in a session of its own, deleted afterwards, so neither
 * the learner's session nor the checks see its values. A line that fails says why, and the lines
 * after it that need its result fail too.
 */
export async function workedOut(working: WorkingStep[], names: Record<string, string>, language: string): Promise<WorkedLine[]> {
  // The sheet's names first, then the names the working gives, then the key itself.
  const given: Record<string, string | Localized> = Object.assign({}, ...working.map((step) => step.names ?? {}));
  const named: Record<string, string> = { ...Object.fromEntries(Object.entries(given).map(([key, name]) => [key, typeof name === 'string' ? name : text(name, language)])), ...names };
  const nameOf = (key: string) => named[key] ?? key;
  const session = `working-${++sessions}`;
  /** The results so far, exact, by key: the lines after show them cut, so the rounding does not add up. */
  const carried: Record<string, string> = {};
  const lines: WorkedLine[] = [];
  try {
    for (const step of working) {
      if (step.line !== undefined) {
        lines.push({ note: step.note, steps: [{ kind: 'line', latex: withNames(step.line, named) }] });
        continue;
      }
      const keys = keysOf(step.formula);
      const left = `{${nameOf(step.quantity)}}`;
      const missing = keys.find((key) => step.values?.[key] === undefined && carried[key] === undefined);
      if (missing) {
        lines.push({ note: step.note, steps: [], error: `No value for ${missing}.` });
        continue;
      }
      const latex = step.formula.replace(SYM, (_, key: string) => placeholder(keys.indexOf(key)));
      const values = keys.map((key, index) => ({ key: `\\xi_${index + 1}`, latex: step.values?.[key] ?? carried[key]! }));
      let calculation: Calculation;
      try {
        calculation = await invoke<Calculation>('calc', { request: { latex, values, sessionId: session } });
      } catch (failure) {
        const message = typeof failure === 'object' && failure !== null && 'error' in failure ? String((failure as { error: unknown }).error) : String(failure);
        lines.push({ note: step.note, steps: [], error: message });
        continue;
      }
      // A plain number in a unit (worked out from numbers alone, as maths does) is that quantity.
      const inAUnit = step.unit && step.unit !== '%' && step.unit !== EURO && calculation.dimension === 'one';
      const result: Expected = inAUnit
        ? { result: `${calculation.result}\\,${unitLatex(step.unit!)}`, value: calculation.value, unit: step.unit! }
        : { result: calculation.result, value: calculation.value, unit: calculation.unit };
      const number = Number(calculation.value);
      const four = Number(number.toPrecision(4));
      const finite = Number.isFinite(number) && !calculation.imaginary;
      carried[step.quantity] = calculation.result;
      // The placeholders back as the names; the result rounded, `≈` where that changes it.
      // Quantus writes the decimal comma; English has a point.
      const back = (text: string) =>
        text.replace(/\\xi_\{(\d+)\}/g, (_, n: string) => `{${nameOf(keys[Number(n) - 1]!)}}`).replace(/(\d)\{,\}(\d)/g, language === 'de' ? '$1{,}$2' : '$1.$2');
      let end = finite ? `${four === number ? '=' : '\\approx'} ${shownValue(four, calculation.unit, calculation.unitLatex, language)}` : `= ${calculation.result}`;
      if (step.unit && finite) end = await inUnit(calculation, step.unit, session, language);
      const steps: WorkedStep[] = calculation.steps
        // A quantity taken as it is (converted only) has no formula to write: not `I = I`.
        .filter((s) => !(s.kind === 'symbolic' && back(s.latex).trim() === left))
        .map((s) => {
          if (s.kind === 'result') return { kind: s.kind, latex: `${left} ${end}` };
          const [latex, cut] = short(back(s.latex), language);
          return { kind: s.kind, latex: `${left} ${cut ? '\\approx' : '='} ${latex}`, ...(s.explanation ? { explanation: s.explanation } : {}) };
        });
      lines.push({ note: step.note, steps, result });
    }
  } finally {
    await invoke('delete_session', { id: session }).catch(() => undefined);
  }
  return lines;
}
