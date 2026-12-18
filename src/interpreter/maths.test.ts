import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Station } from '@sdk/model';
import { loadEngineNow } from '../test/engine';
import { sheetChecks } from '../test/family-tests';
import type { Data } from '../format/lesson';
import { drawValues } from './draw-values';
import './forms';
import type { Locales } from './locales';
import { isolate } from './maths';
import { formulaLatex, parseFormula } from './formula';
import { sheetOf } from './sheet';

loadEngineNow();

const H = ['h', 'h', 'h'];

const TARIFF: Data = {
  id: 'tariff',
  family: 'M1',
  values: {
    fee: { draw: '5..15', unit: '€', symbol: 'K_0' },
    price: { draw: '0.05..0.15 step 0.01', unit: '€/min', symbol: 'p' },
    minutes: { draw: '100..300 step 10', unit: 'min', symbol: 'x' },
    total: { is: 'fee + price * minutes', unit: '€', symbol: 'K' },
    eq: { equation: { left: 'fee + price * x', right: 'total', unknown: 'x', unit: 'min' } },
  },
  text: 'text',
  parts: [
    {
      title: 'part',
      stations: [
        { given: ['fee', 'price', 'total'] },
        { asked: ['minutes'] },
        { 'set-up': { id: 'setup', equation: 'eq', wrong: [{ left: 'fee * x + price', why: 'wrong.swapped' }, { left: 'price * x', why: 'wrong.fee' }], hints: H } },
        { value: { id: 'solve', of: 'minutes', formula: '(total - fee) / price', hints: H } },
        { probe: { id: 'probe', equation: 'eq', step: 10, hints: H } },
      ],
    },
  ],
};

const SPEED: Data = {
  id: 'speed',
  family: 'M2',
  values: { s: { draw: '20..80', unit: 'km', symbol: 's' }, v: { draw: '10..20', unit: 'km/h', symbol: 'v' }, t: { is: 's / v', unit: 'h', symbol: 't' } },
  text: 'text',
  parts: [{ title: 'part', stations: [{ given: ['s', 'v'] }, { asked: ['t'] }, { rearrange: { id: 'solve-for', formula: 'v = s / t', for: 't', hints: H } }] }],
};

const EN = {
  tariff: {
    title: 'Tariff',
    text: 'A fee of {fee} and {price} per minute cost {total}: {eq}, or {eq|numbers}.',
    part: 'Part',
    h: 'Hint',
    wrong: { swapped: 'Fee and price swapped.', fee: 'The fee is missing.' },
    setup: { title: 'The equation', question: 'Set it up.' },
    solve: { title: 'Solve', question: 'How many minutes?' },
    probe: { title: 'The check', question: 'Which passes?' },
  },
  speed: { title: 'Speed', text: '{s} at {v}.', part: 'Part', h: 'Hint', 'solve-for': { title: 'Rearrange', question: 'Solve for $t$.' } },
};
const LOCALES: Locales = { languages: ['en', 'de'], fallback: 'en', files: { en: EN, de: EN } };

const sheet = (lesson: Data, seed: string) => sheetOf(drawValues(lesson, lesson.id as string, `lessons/${lesson.id}.yaml`, 'default', new Random(seed)), LOCALES, lesson);
const station = (stations: Station[], id: string) => stations.find((s) => s.id === id)!;

describe('the equation template', () => {
  const s = sheet(TARIFF, '1');
  const stations = s.parts[0].stations;

  it('solves the equation exactly and writes it in symbols and in numbers', () => {
    expect(s.scenario.en).toMatch(/: \$K_0 \+ p \\cdot x = K\$, or \$\d+\.\d\d \+ 0\.\d\d \\cdot x = \d+\.\d\d\$\.$/);
  });

  it('sets it up chosen on levels 1–2 and typed on 3–4', () => {
    const [choice, typed] = [station(stations, 'setup-choice'), station(stations, 'setup')];
    expect(choice.levels).toEqual([1, 2]);
    expect(typed.levels).toEqual([3, 4]);
    if (choice.check.type !== 'choice' || typed.check.type !== 'equation') throw new Error();
    expect(choice.check.options).toHaveLength(3);
    expect(choice.check.options.filter((o) => !o.right).every((o) => o.why)).toBe(true);
    expect(typed.check.expected).toEqual(['K_0 + p \\cdot x = K']);
    expect(choice.title.en).toBe('The equation');
  });

  it('probes the solution among others a step off, each with its substitution', () => {
    const check = station(stations, 'probe').check;
    if (check.type !== 'choice') throw new Error();
    expect(check.options).toHaveLength(3);
    for (const o of check.options.filter((o) => !o.right)) expect(o.why!.en).toMatch(/\\neq/);
  });
});

describe('writing a formula', () => {
  it('brackets a list’s sum written out where a sum needs it, not in a fraction', () => {
    const terms = (name: string) => (name === 'p' ? 'P_1 + P_2' : undefined);
    const latex = (formula: string) => formulaLatex(parseFormula(formula), (n) => n, terms);
    expect(latex('sum(p) / u')).toBe('\\frac{P_1 + P_2}{u}');
    expect(latex('sum(p) * u')).toBe('\\left(P_1 + P_2\\right) \\cdot u');
    expect(latex('i - sum(p)')).toBe('i - \\left(P_1 + P_2\\right)');
  });
});

describe('rearranging', () => {
  it('undoes operation after operation around the quantity asked', () => {
    const steps = isolate(parseFormula('v'), parseFormula('s / t'), 't');
    expect(steps.map((st) => `${formulaLatex(st.left, (n) => n)} = ${formulaLatex(st.right, (n) => n)}`)).toEqual(['\\frac{s}{t} = v', 't = \\frac{s}{v}'].slice(1));
    const power = isolate(parseFormula('p'), parseFormula('i^2 * r'), 'i');
    expect(formulaLatex(power.at(-1)!.right, (n) => n)).toBe('\\sqrt{\\frac{p}{r}}');
  });

  it('asks the formula solved for it, the value in numbers the solution', () => {
    const typed = station(sheet(SPEED, '1').parts[0].stations, 'solve-for');
    expect(typed.check).toMatchObject({ type: 'equation', expected: ['t = \\frac{s}{v}'], solvedFor: 't' });
    expect(typed.solution.en).toMatch(/^\$t = \\frac\{s\}\{v\} = .*\\mathrm\{h\}\$$/);
  });
});

describe('tariff sheets', () => {
  for (const seed of ['1', '2', '3']) describe(`?seed=${seed}`, () => sheetChecks(sheet(TARIFF, seed)));
});

describe('speed sheets', () => {
  for (const seed of ['1', '2']) describe(`?seed=${seed}`, () => sheetChecks(sheet(SPEED, seed)));
});
