/**
 * Builders for the stations lessons write most often, so that a lesson says only what is its
 * own: the texts, the check, what it builds on. Each gives a plain `Station`.
 */
import type { EditorElement } from '@quantus/circuit/model';
import type { FrameTerminal } from '@quantus/schematic/frames';
import type { Change, Check, GivenValue, ModelOption, Named, Quantity, ValueCheck } from '@sdk/checks';
import { turnedElements } from '@sdk/circuit';
import type { Hint, Station, WorkingStep } from '@sdk/model';
import type { Random } from '@sdk/random';
import { both, type Localized } from '@sdk/text';
import { engine, PLACEHOLDER, type Amount } from '@sdk/values';

/** A stage of help as written: a formula alike in both languages, a text, or a text with the info card it links. */
export type HintText = string | Localized | Hint;

/** One stage of help, from what a lesson writes. */
export const hint = (h: HintText): Hint => (typeof h === 'string' ? { text: both(h) } : 'text' in h ? h : { text: h });

/** The three stages of help: a thought prompt, a hint, the approach. */
export const hints = (prompt: HintText, nudge: HintText, approach: HintText): Station['hints'] => [hint(prompt), hint(nudge), hint(approach)];

/** What every station builder takes beside its check: the station without its kind, check and help. */
type Common = Omit<Station, 'kind' | 'check' | 'hints' | 'solution'> & {
  hints: [HintText, HintText, HintText];
};

/**
 * A10 (or A14, A22): a value with its unit, checked against the engine's. The example answer is
 * that of the quantity asked, the solution the approach unless given.
 */
export function valueStation(o: Common & { kind?: 'A10' | 'A14' | 'A22'; check: Omit<ValueCheck, 'type'>; solution?: Localized }): Station {
  const { kind = 'A10', check, hints: help, solution, ...rest } = o;
  const stages = hints(...help);
  const placeholder = check.quantity ? PLACEHOLDER[check.quantity] : undefined;
  return {
    ...(placeholder ? { placeholder } : {}),
    ...rest,
    kind,
    check: { type: 'value', ...check } as ValueCheck & { type: 'value' },
    hints: stages,
    solution: solution ?? stages[2].text,
  };
}

/** A quantity whose tendency is asked: a part's current, voltage, power or resistance. */
export type TendencyQuantity = Named & { part: string; quantity: Quantity };

/** A7: after `changes`, does each quantity rise, fall or stay; the quantities in an order drawn from `random`. */
export function tendencyStation(
  random: Random,
  o: Omit<Common, 'id' | 'title'> & { id?: string; title?: Localized; changes: Change[]; quantities: TendencyQuantity[]; solution: Localized },
): Station {
  const { id = 'tendency', title = { en: 'What changes?', de: 'Was ändert sich?' }, changes, quantities, hints: help, solution, ...rest } = o;
  return { id, kind: 'A7', title, ...rest, check: { type: 'tendency', changes, quantities: random.shuffle(quantities) }, hints: hints(...help), solution };
}

/** A14: a current worked out (of `part`), given in milliamperes. */
export const milliamperes = (part: string, after: string[], working?: WorkingStep[]): Station => ({
  id: 'milliamperes',
  kind: 'A14',
  title: { en: 'The current in milliamperes', de: 'Der Strom in Milliampere' },
  question: { en: 'Give the current in milliamperes.', de: 'Gib den Strom in Milliampere an.' },
  check: { type: 'value', part, quantity: 'current', unit: 'mA' },
  placeholder: '250mA',
  after,
  cards: ['units'],
  hints: hints(
    { en: 'What does the “m” in mA stand for?', de: 'Wofür steht das „m“ in mA?' },
    { text: { en: 'Milli is a thousandth: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.', de: 'Milli ist ein Tausendstel: $1\\,\\mathrm{A} = 1000\\,\\mathrm{mA}$.' }, card: 'units' },
    { en: 'Move the decimal point three places to the right.', de: 'Schiebe das Komma um drei Stellen nach rechts.' },
  ),
  solution: { en: 'Multiply the value in amperes by 1000.', de: 'Multipliziere den Wert in Ampere mit 1000.' },
  ...(working ? { working } : {}),
});

/**
 * A line of a station's working: `quantity` (a key, as `\\sym{key}`) worked out from `formula`
 * (its right side, the quantities as `\\sym{key}`) with `values`, each an amount or LaTeX the
 * engine reads; the results of earlier lines need none.
 */
export function worked(quantity: string, formula: string, values: { [key: string]: Amount | string | undefined } = {}, more: { note?: Localized; names?: Record<string, string | Localized>; unit?: string } = {}): WorkingStep {
  const read = Object.fromEntries(Object.entries(values).flatMap(([key, value]) => (value === undefined ? [] : [[key, typeof value === 'string' ? value : engine(value)]])));
  return { ...more, quantity, formula, ...(Object.keys(read).length ? { values: read } : {}) };
}

/** A value the text gives (LaTeX, per language where it has a decimal comma) and its quantity. */
export interface Given extends Named {
  value: string | Localized;
  /** The words around it in the text. */
  note?: Localized;
  /** An amount of money, or a price per unit. */
  currency?: boolean;
}

/**
 * A5 "What is given?": each value of the text to its quantity, chips on level 1 and typed lines
 * above. Offered are the quantities given and the `decoys` whose letter none of them has, or
 * exactly `symbols` where the lesson lists them itself.
 */
export function givenStation(
  given: Given[],
  o: { hints: [HintText, HintText, HintText]; cards?: string[]; decoys?: Named[]; symbols?: Named[] },
): Station {
  const letters = new Set(given.map((g) => g.symbol[0]));
  const symbols: Named[] = o.symbols ?? [
    ...given.map(({ id, symbol, names }) => ({ id, symbol, ...(names ? { names } : {}) })),
    ...(o.decoys ?? []).filter((d) => !letters.has(d.symbol)),
  ];
  const items: GivenValue[] = given.map((g) => ({ value: g.value, ...(g.note ? { note: g.note } : {}), answers: [g.id], ...(g.currency ? { currency: true } : {}) }));
  return {
    id: 'given',
    kind: 'A5',
    title: { en: 'What is given?', de: 'Was ist gegeben?' },
    question: { en: 'Which quantity does each value from the text stand for?', de: 'Für welche Größe steht jeder Wert aus dem Text?' },
    check: { type: 'assign', symbols, items },
    ...(o.cards ? { cards: o.cards } : {}),
    hints: hints(...o.hints),
    solution: { en: 'Each value goes to its quantity:', de: 'Jeder Wert gehört zu seiner Größe:' },
  };
}

/**
 * A28 "What is asked?": the symbols of the quantities the task asks for, a line each; asked from
 * level 2 on. `question` says in words what they are, where the default does not fit.
 */
export function askedStation(
  quantities: Named[],
  o: { hints: [HintText, HintText, HintText]; after?: string[]; cards?: string[]; question?: Localized; placeholder?: string },
): Station {
  return {
    id: 'asked',
    kind: 'A28',
    title: { en: 'What is asked?', de: 'Was ist gesucht?' },
    question: o.question ?? {
      en: 'Write down the symbols of the quantities the task asks for, a line each.',
      de: 'Schreibe die Formelzeichen der Größen auf, nach denen die Aufgabe fragt, eine Zeile je Größe.',
    },
    check: { type: 'asked', quantities },
    ...(o.placeholder ? { placeholder: o.placeholder } : {}),
    ...(o.after ? { after: o.after } : {}),
    ...(o.cards ? { cards: o.cards } : {}),
    hints: hints(...o.hints),
    solution: { en: 'The quantities asked:', de: 'Die gesuchten Größen:' },
  };
}

/** A1: a model to choose for a placeholder frame: its parts with some swapped for others. */
export interface ModelSpec extends Omit<ModelOption, 'elements' | 'terminals' | 'picture'> {
  /** Parts of the frame's contents, each swapped for another (a wire, another source). */
  swaps?: [EditorElement, EditorElement][];
}

/**
 * A1: the options for a placeholder frame holding `inside`, its terminals following the parts
 * swapped, in an order drawn from `random`; each picture turned by `turn` quarters where the
 * parts as placed would draw too narrow.
 */
export function modelChoice(random: Random, inside: EditorElement[], terminals: FrameTerminal[] | undefined, specs: ModelSpec[], turn = 0): ModelOption[] {
  const options = specs.map(({ swaps = [], ...spec }): ModelOption => {
    const to = (id: string) => swaps.find(([from]) => from.id === id)?.[1];
    const elements = inside.map((e) => to(e.id) ?? e);
    return { ...spec, elements, terminals: terminals?.map((t) => ({ ...t, part: to(t.part)?.id ?? t.part })) };
  });
  return random.shuffle(turn ? options.map((o) => ({ ...o, picture: turnedElements(o.elements, turn) })) : options);
}

// ---------------------------------------------------------------------------------------------
// The logic and number stations of the digital pack (A25, A26, A29–A35).

/** The code of each logic and number kind. */
const LOGIC_CODES = { truthTable: 'A25', number: 'A26', kvFill: 'A29', kvBlocks: 'A30', expression: 'A31', terms: 'A32', qmcTable: 'A33', gates: 'A34', bitRow: 'A35' } as const;

export type LogicKind = keyof typeof LOGIC_CODES;

/**
 * A station of a logic or number kind: a truth table, a number in a base, a KV map, blocks on it,
 * an expression, terms, a Quine–McCluskey table, a gate circuit or a bit row.
 */
export function logicStation<T extends LogicKind>(type: T, o: Common & { check: Omit<Extract<Check, { type: T }>, 'type'>; solution: Localized }): Station {
  const { check, hints: help, ...rest } = o;
  return { ...rest, kind: LOGIC_CODES[type], check: { type, ...check } as unknown as Check, hints: hints(...help) };
}

/**
 * A34 on desktop and tablet, and on a phone instead the choice of the right circuit among
 * `others` (two expressions that are not the function), drawn as gate circuits.
 */
export function gatesStation(random: Random, o: Common & { check: Omit<Check<'gates'>, 'type'>; others: [string, string]; solution: Localized }): Station {
  const { others, ...rest } = o;
  const station = logicStation('gates', rest);
  const f = o.check.function;
  const output = f.name ?? 'f';
  const options = random.shuffle([
    { id: 'right', latex: o.check.example, right: true },
    { id: 'other1', latex: others[0], right: false },
    { id: 'other2', latex: others[1], right: false },
  ]).map((option, k) => ({
    id: option.id,
    text: { en: `Circuit ${k + 1}`, de: `Schaltung ${k + 1}` },
    logic: { inputs: f.inputs, latex: option.latex, output },
    right: option.right,
    ...(option.right ? {} : { why: { en: 'Try its switches: in some row its lamp is not the function.', de: 'Probier ihre Schalter: In einer Zeile ist ihre Lampe nicht die Funktion.' } }),
  }));
  return {
    ...station,
    devices: ['desktop', 'tablet'],
    instead: {
      ...station,
      kind: 'A6',
      question: { en: 'Which of these circuits is it?', de: 'Welche dieser Schaltungen ist es?' },
      check: { type: 'choice', options },
    },
  };
}
