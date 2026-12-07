import { beforeAll, describe, expect, it } from 'vitest';
import type { Kirchhoff } from '@quantus/api';
import { fromFile, terminals, type EditorElement } from '@quantus/circuit/model';
import type { Point } from '@quantus/schematic/geometry';
import { loop, part, series } from '@sdk/circuit';
import basicKirchhoff from '@quantus-root/example_circuits/basic_kirchhoff.json';
import { check, checkBuild, checkEquation, checkGiven, checkStation, curveAt, euros, leadingNumber, rounded, solutionValue, solveChanged, tendencies, type Context } from './check';
import type { Check, ValueCheck } from './worksheet/model';
import { loadEngineForTests } from './test/engine';

beforeAll(loadEngineForTests);

const current: ValueCheck = { part: 'R1', quantity: 'current' };
const voltage: ValueCheck = { part: 'R1', quantity: 'voltage' };
const other: ValueCheck = { part: 'R2', quantity: 'current' };

/** A solution with only what `check` reads: the values at R1 and R2. */
const solution = {
  elements: [
    { id: 'R1', current: { result: '\\frac{2}{30}\\,\\mathrm{A}' }, voltage: { result: '2\\,\\mathrm{V}' } },
    { id: 'R2', current: { result: '\\frac{1}{30}\\,\\mathrm{A}' }, voltage: { result: '1\\,\\mathrm{V}' } },
  ],
} as unknown as Kirchhoff;
const context: Context = { elements: [], solution, others: [{ title: { en: 'I2' }, check: other }] };

describe('check', () => {
  it('takes the right value, in any prefix and with either sign', async () => {
    expect(await check('66.7mA', current, context)).toEqual({ kind: 'right' });
    expect(await check('0.0667A', current, context)).toEqual({ kind: 'right' });
    expect(await check('6.67e-2 A', current, context)).toEqual({ kind: 'right' });
    expect(await check('-2V', voltage, context)).toEqual({ kind: 'right' });
    expect(await check('2000mV', voltage, context)).toEqual({ kind: 'right' });
  });

  it('reads a decimal comma', async () => {
    expect(await check('0,0667A', current, context)).toEqual({ kind: 'right' });
    expect(await check('66,7 mA', current, context)).toEqual({ kind: 'right' });
  });

  it('turns down a wrong value', async () => {
    expect(await check('3V', voltage, context)).toEqual({ kind: 'wrong' });
    expect(await check('60mA', current, context)).toEqual({ kind: 'wrong' });
  });

  it('honours the task tolerance and an estimate within a factor', async () => {
    expect(await check('70mA', { ...current, tolerance: 0.1 }, context)).toEqual({ kind: 'right' });
    expect(await check('0.2A', { ...current, factor: 3 }, context)).toEqual({ kind: 'right' });
    expect(await check('0.3A', { ...current, factor: 3 }, context)).toEqual({ kind: 'wrong' });
  });

  it('checks against a fixed value, and names it rounded', async () => {
    expect(await check('1500 mA', { expected: '1.5\\,\\mathrm{A}' }, context)).toEqual({ kind: 'right' });
    expect(await solutionValue({ type: 'value', expected: '\\frac{20}{3}\\,\\mathrm{Wh}' }, null, context, 'en')).toBe('6.667\\,\\mathrm{Wh}');
  });

  it('diagnoses a missing unit', async () => {
    expect(await check('2', voltage, context)).toEqual({ kind: 'noUnit' });
  });

  it('diagnoses the wrong quantity', async () => {
    expect(await check('2A', voltage, context)).toEqual({ kind: 'dimension' });
  });

  it('diagnoses the wrong sign where the sign counts', async () => {
    expect(await check('-2V', { ...voltage, signed: true }, context)).toEqual({ kind: 'sign' });
    expect(await check('2V', { ...voltage, signed: true }, context)).toEqual({ kind: 'right' });
  });

  it('diagnoses a factor 1000', async () => {
    expect(await check('66.7A', current, context)).toEqual({ kind: 'prefix' });
    expect(await check('2mV', voltage, context)).toEqual({ kind: 'prefix' });
  });

  it('diagnoses a value rounded too coarsely', async () => {
    expect(await check('70mA', current, context)).toEqual({ kind: 'rounded' });
    expect(await check('0,07 A', current, context)).toEqual({ kind: 'rounded' });
  });

  it('diagnoses the value of another quantity asked for', async () => {
    expect(await check('33.3mA', current, context)).toEqual({ kind: 'swapped', with: { en: 'I2' } });
  });

  it('asks for the unit a conversion wants', async () => {
    expect(await check('66.7mA', { ...current, unit: 'A' }, context)).toEqual({ kind: 'unitAsked', unit: 'A' });
    expect(await check('0.0667A', { ...current, unit: 'A' }, context)).toEqual({ kind: 'right' });
  });

  it('passes on what Quantus cannot read', async () => {
    const verdict = await check('2V)(', voltage, context);
    expect(verdict.kind).toBe('unreadable');
    expect(verdict.kind === 'unreadable' && verdict.reason).toBeTruthy();
  });

  it('waits while there is no solution', async () => {
    expect(await check('2V', voltage, { elements: [], solution: null })).toEqual({ kind: 'waiting' });
  });
});

describe('leadingNumber', () => {
  it('counts significant digits', () => {
    expect(leadingNumber('70mA')).toEqual({ value: 70, digits: 1 });
    expect(leadingNumber('0,070 A')).toEqual({ value: 0.07, digits: 2 });
    expect(leadingNumber('66.7')).toEqual({ value: 66.7, digits: 3 });
    expect(leadingNumber('6.7e-2')).toEqual({ value: 0.067, digits: 2 });
    expect(leadingNumber('\\frac{2}{3}')).toBeNull();
  });
});

describe('rounded', () => {
  const precise = { result: '', value: '66.666666666666666667', unit: 'mA' };

  it('gives four significant digits in the language', () => {
    expect(rounded(precise, 'en')).toBe('66.67\\,\\mathrm{mA}');
    expect(rounded(precise, 'de')).toBe('66{,}67\\,\\mathrm{mA}');
  });

  it('writes Unicode units in LaTeX', () => {
    expect(rounded({ result: '', value: '1.5', unit: 'kΩ' }, 'en')).toBe('1.5\\,\\mathrm{k\\Omega }');
    expect(rounded({ result: '', value: '5', unit: 'µA' }, 'en')).toBe('5\\,\\mathrm{\\mu A}');
  });

  it('falls back to the exact result, or nothing', () => {
    expect(rounded({ result: '2\\,\\mathrm{V}', value: null, unit: null }, 'en')).toBe('2\\,\\mathrm{V}');
    expect(rounded(null, 'en')).toBeNull();
  });
});

describe('own intermediate result (A11)', () => {
  it('checks the quantity the learner chose, not against other stations', async () => {
    expect(await checkStation({ type: 'own' }, { part: 'R2', quantity: 'voltage', value: '1V' }, context)).toEqual({ kind: 'right' });
    expect(await checkStation({ type: 'own' }, { part: 'R1', quantity: 'current', value: '33.3mA' }, context)).toEqual({ kind: 'wrong' });
  });

  it('names the value of the quantity chosen as the solution', async () => {
    expect(await solutionValue({ type: 'own' }, { part: 'R2', quantity: 'voltage', value: '' }, context, 'en')).toBe('1\\,\\mathrm{V}');
    expect(await solutionValue({ type: 'own' }, null, context, 'en')).toBeNull();
  });
});

describe('tendency (A7)', () => {
  /** 100 V, R1 in series with R2 and R3 in parallel, 1 kΩ each. */
  const elements = fromFile(basicKirchhoff);
  const quantities = [
    { id: 'I1', symbol: 'I_1', part: 'R1', quantity: 'current' as const },
    { id: 'I2', symbol: 'I_2', part: 'R2', quantity: 'current' as const },
    { id: 'I3', symbol: 'I_3', part: 'R3', quantity: 'current' as const },
    { id: 'U1', symbol: 'U_1', part: 'R1', quantity: 'voltage' as const },
  ];
  const doubled: Check<'tendency'> = { type: 'tendency', changes: [{ part: 'R3', set: { r: '2k\\Omega' } }], quantities };
  const removed: Check<'tendency'> = { type: 'tendency', changes: [{ part: 'R3', remove: true }], quantities };
  const louder: Check<'tendency'> = { type: 'tendency', changes: [{ part: 'R2', set: { r: '1000\\Omega' } }], quantities };

  it('solves both circuits and compares each quantity', async () => {
    const solution = await solveChanged(elements, []);
    const context = { elements, solution };
    expect(await tendencies(doubled, context)).toEqual({ I1: 'down', I2: 'up', I3: 'down', U1: 'down' });
    expect(await tendencies(removed, context)).toEqual({ I1: 'down', I2: 'up', I3: 'down', U1: 'down' });
    expect(await tendencies(louder, context)).toEqual({ I1: 'same', I2: 'same', I3: 'same', U1: 'same' });
  });

  it('marks the quantities guessed wrong, and names the right ones as the solution', async () => {
    const context = { elements, solution: await solveChanged(elements, []) };
    expect(await checkStation(doubled, { I1: 'down', I2: 'up', I3: 'down', U1: 'down' }, context)).toEqual({ kind: 'right' });
    expect(await checkStation(doubled, { I1: 'down', I2: 'down', I3: 'down', U1: 'up' }, context)).toEqual({ kind: 'some', wrong: ['I2', 'U1'] });
    expect(await solutionValue(doubled, null, context, 'en')).toBe('I_1\\,\\downarrow,\\quad I_2\\,\\uparrow,\\quad I_3\\,\\downarrow,\\quad U_1\\,\\downarrow');
  });
});

describe('variation (A22)', () => {
  const elements = fromFile(basicKirchhoff);
  const before: ValueCheck = { part: 'R1', quantity: 'current' };
  const without: ValueCheck = { part: 'R1', quantity: 'current', changes: [{ part: 'R3', remove: true }] };

  it('checks the value in the changed circuit, and notices the value from before the change', async () => {
    const context: Context = { elements, solution: await solveChanged(elements, []), others: [{ title: { en: 'I1' }, check: before }, { title: { en: 'I1 without R3' }, check: without }] };
    expect(await check('50mA', without, context)).toEqual({ kind: 'right' });
    expect(await check('66.7mA', without, context)).toEqual({ kind: 'swapped', with: { en: 'I1' } });
    expect(await solutionValue({ type: 'value', ...without }, null, context, 'en')).toBe('50\\,\\mathrm{mA}');
  });
});

describe('the stations that work with the circuit', () => {
  const twelve = part({ id: 'V1', kind: 'voltageSource', u: '12V' });
  const requirement = { part: 'RL', quantity: 'voltage' as const, min: '4.9\\,\\mathrm{V}', max: '5.1\\,\\mathrm{V}', text: { en: '5 V at RL' } };
  const build = (elements: EditorElement[]): Check<'build'> => ({ type: 'build', start: elements.filter((e) => e.id === 'V1' || e.id === 'RL'), palette: ['resistor', 'wire'], requirements: [requirement], example: [] });

  it('A15: takes any circuit that meets the requirements', async () => {
    const divider = loop(twelve, series([part({ id: 'RL', kind: 'resistor', r: '5\\Omega' }), part({ id: 'R1', kind: 'resistor', r: '7\\Omega' })])).elements;
    expect(await checkBuild(build(divider), divider)).toEqual({ kind: 'right' });
    const off = loop(twelve, series([part({ id: 'RL', kind: 'resistor', r: '5\\Omega' }), part({ id: 'R1', kind: 'resistor', r: '5\\Omega' })])).elements;
    expect(await checkBuild(build(divider), off)).toEqual({ kind: 'build', unmet: [{ en: '5 V at RL' }] });
    expect(await checkBuild(build(divider), off.filter((e) => e.id !== 'RL'))).toEqual({ kind: 'given', part: 'RL' });
    expect((await checkBuild(build(divider), divider.filter((e) => e.kind !== 'wire'))).kind).toBe('unsolved');
  });

  it('A20: checks a sketch against the curve the engine works out', async () => {
    expect(await curveAt('\\frac{12}{x}', [2, 4])).toEqual([6, 3]);
    const sketch: Check = { type: 'sketch', plot: { latex: '\\frac{12}{x}', x: { symbol: 'R', unit: '\\Omega', min: 1, max: 6 }, y: { symbol: 'I', unit: 'A', min: 0, max: 12 } }, xs: [2, 4], tolerance: 0.05 };
    expect(await checkStation(sketch, { 0: '6.2', 1: '3' }, context)).toEqual({ kind: 'right' });
    expect(await checkStation(sketch, { 0: '6.2', 1: '5' }, context)).toEqual({ kind: 'some', wrong: ['1'] });
  });

  it('checks a value of the equivalent source between two points', async () => {
    // 12 V over 2 Ω and 2 Ω: U_0 = 6 V across the lower one, R_i = 1 Ω.
    const circuit = loop(twelve, series([part({ id: 'R2', kind: 'resistor', r: '2\\Omega' }), part({ id: 'R1', kind: 'resistor', r: '2\\Omega' })])).elements;
    const { a, b } = terminals(circuit.find((e) => e.id === 'R2')!);
    const at: [Point, Point] = [b!, a!];
    const here: Context = { elements: circuit, solution: null };
    const network = circuit.map((e) => e.id);
    expect(await check('6V', { source: 'voltage', at, network }, here)).toEqual({ kind: 'right' });
    expect(await check('1Ohm', { source: 'resistance', at, network }, here)).toEqual({ kind: 'right' });
    expect(await check('6A', { source: 'current', at, network }, here)).toEqual({ kind: 'right' });
  });
});

describe('carried results (Folgefehler)', () => {
  // 12 V over the fridge RL = 2 Ω and a cable of 1 Ω: 4 A.
  const circuit = loop(part({ id: 'V1', kind: 'voltageSource', u: '12V' }), series([part({ id: 'RL', kind: 'resistor', r: '2\\Omega' }), part({ id: 'R1', kind: 'resistor', r: '1\\Omega' })])).elements;
  const current: ValueCheck = { part: 'R1', quantity: 'current' };
  const solved = async (changes: Parameters<typeof solveChanged>[1]) => (await solveChanged(circuit, changes))!;

  it('takes a result worked out from the learner’s own wrong earlier one, and says from which part', async () => {
    const here: Context = { elements: circuit, solution: await solved([]), carried: { changes: [{ part: 'RL', set: { r: '3 Ohm' } }], from: ['a'] } };
    expect(await check('4A', current, here)).toEqual({ kind: 'right' });
    expect(await check('3A', current, here)).toEqual({ kind: 'right', carried: ['a'] });
    expect(await check('5A', current, here)).toEqual({ kind: 'wrong' });
  });

  it('reads the earlier answer as the learner typed it', async () => {
    for (const typed of ['3Ohm', '3\\,\\Omega', '3 Ω', '3000mOhm', '2{,}5 Ω']) {
      const here: Context = { elements: circuit, solution: await solved([]), carried: { changes: [{ part: 'RL', set: { r: typed } }], from: ['a'] } };
      const expected = typed.startsWith('2') ? '3.43A' : '3A';
      expect(await check(expected, current, here), typed).toEqual({ kind: 'right', carried: ['a'] });
    }
  });

  it('does not carry into a fixed value', async () => {
    const here: Context = { elements: circuit, solution: await solved([]), carried: { changes: [{ part: 'RL', set: { r: '3Ohm' } }], from: ['a'] } };
    expect(await check('3A', { expected: '4\\,\\mathrm{A}' }, here)).toEqual({ kind: 'wrong' });
  });

  it('reads a unit squared or cubed as a keyboard writes it', async () => {
    const volume: ValueCheck = { expected: '240\\,\\mathrm{cm}^{3}' };
    for (const answer of ['240 cm³', '240cm^3', '0,24 dm³']) expect(await check(answer, volume, context), answer).toEqual({ kind: 'right' });
    expect(await check('12 m²', { expected: '12\\,\\mathrm{m}^{2}' }, context)).toEqual({ kind: 'right' });
  });
});

describe('money', () => {
  const cost: ValueCheck = { expected: '\\frac{1234}{100}', currency: true };
  it('takes euros with or without their sign, and cents', async () => {
    for (const answer of ['12.34', '12,34 €', '12.34€', '12.34 EUR', '1234 ct']) expect(await check(answer, cost, context), answer).toEqual({ kind: 'right' });
    expect(await check('12.00 €', cost, context)).toEqual({ kind: 'wrong' });
  });
  it('reads a price per unit as the euros per unit', () => {
    for (const price of ['0,09 €/min', '0{,}09\\,\\frac{\\text{€}}{\\mathrm{min}}', '0.09\\,\\tfrac{€}{\\mathrm{m}^{2}}', '0,09 € pro Minute', '0.09\\euro'])
      expect(euros(price).trim(), price).toMatch(/^0(\.|,|\{,\})09$/);
    expect(euros('9 ct/min')).toBe('\\frac{9}{100}');
  });
  it('names the amount with the euro sign', async () => {
    expect(await solutionValue({ type: 'value', ...cost }, null, context, 'de')).toBe('12{,}34\\,€');
  });
});

describe('checkGiven', () => {
  const items = [
    { id: 'Uq', value: '12\\,\\mathrm{V}', names: ['U_q', 'U_0'] },
    { id: 'I', value: { en: '2.5\\,\\mathrm{A}', de: '2{,}5\\,\\mathrm{A}' }, names: ['I'] },
  ];

  it('takes every value under a name it may take, in any prefix', async () => {
    expect(await checkGiven(items, ['U_q = 12\\,\\mathrm{V}', 'I = 2500\\,\\mathrm{mA}'])).toEqual({ kind: 'right', names: { Uq: 'U_q', I: 'I' } });
    expect(await checkGiven(items, ['I=2,5A', '', 'U_0 = 12000mV'])).toEqual({ kind: 'right', names: { Uq: 'U_0', I: 'I' } });
  });

  it('warns about another index, and keeps the name', async () => {
    expect(await checkGiven(items, ['U_B = 12V', 'I = 2.5A'])).toEqual({
      kind: 'right',
      warnings: [{ kind: 'otherName', name: 'U_B', usual: 'U_q' }],
      names: { Uq: 'U_B', I: 'I' },
    });
  });

  it('takes an amount of money or a price with €, ct, a unit after it, or none', async () => {
    const money = [
      { id: 'K', value: { en: '18.45\\,\\text{€}', de: '18{,}45\\,\\text{€}' }, names: ['K'], currency: true },
      { id: 'p', value: { en: '0.09\\,\\tfrac{\\text{€}}{\\mathrm{min}}', de: '0{,}09\\,\\tfrac{\\text{€}}{\\mathrm{min}}' }, names: ['p'], currency: true },
      { id: 't', value: '30\\,\\mathrm{min}', names: ['t'] },
    ];
    for (const lines of [
      ['K = 18,45 €', 'p = 0,09 €/min', 't = 30 min'],
      ['K = 18.45', 'p = 9 ct', 't = 0.5 h'],
      ['p = 0{,}09\\,\\frac{\\text{€}}{\\mathrm{min}}', 'K = 1845 ct', 't = 30min'],
    ])
      expect(await checkGiven(money, lines), lines.join('; ')).toMatchObject({ kind: 'right' });
    expect(await checkGiven(money, ['K = 18,45 kg', 'p = 0,09 €/min', 't = 30 min'])).not.toMatchObject({ kind: 'right' });
  });

  it('says how many values are missing, not which', async () => {
    expect(await checkGiven(items, ['I = 2.5A'])).toEqual({ kind: 'lines', problems: [{ key: 'missing', n: 1 }], wrong: [] });
  });

  it('marks a value not in the text', async () => {
    expect(await checkGiven(items, ['U_q = 12V', 'I = 2.5A', 'R = 4.8\\Omega'])).toEqual({ kind: 'lines', problems: [{ key: 'notGiven' }], wrong: ['2'] });
  });

  it('marks a letter that does not fit the unit', async () => {
    expect(await checkGiven(items, ['U_q = 12V', 'U = 2.5A'])).toMatchObject({ kind: 'lines', problems: [{ key: 'letter' }], wrong: ['1'] });
  });

  it('marks a name used twice, and a value given twice', async () => {
    expect(await checkGiven(items, ['U = 12V', 'U = 2.5A'])).toMatchObject({ kind: 'lines', wrong: ['1', '0'] });
    expect(((await checkGiven(items, ['U = 12V', 'U = 2.5A'])) as { problems: unknown[] }).problems).toContainEqual({ key: 'twice' });
    expect(await checkGiven(items, ['U_q = 12V', 'U_0 = 12V', 'I = 2.5A'])).toMatchObject({ kind: 'lines', problems: [{ key: 'again' }], wrong: ['0', '1'] });
  });

  it('takes a value the text gives twice under each name', async () => {
    const twice = [
      { id: 'R1', value: '47\\,\\Omega', names: ['R_1'] },
      { id: 'R2', value: '47\\,\\Omega', names: ['R_2'] },
    ];
    expect(await checkGiven(twice, ['R_2 = 47\\Omega', 'R_1 = 47\\Omega'])).toEqual({ kind: 'right', names: { R1: 'R_1', R2: 'R_2' } });
    expect(await checkGiven(twice, ['R_a = 47\\Omega', 'R_b = 47\\Omega'])).toMatchObject({ kind: 'right', names: { R1: 'R_a', R2: 'R_b' } });
  });

  it('marks a line it cannot read', async () => {
    expect(await checkGiven(items, ['U_q = 12V', 'I 2.5A'])).toMatchObject({ kind: 'lines', problems: [{ key: 'unreadable' }, { key: 'missing', n: 1 }], wrong: ['1'] });
    expect(await checkGiven(items, ['U_q = 12V', 'I = 2.5)'])).toMatchObject({ problems: [{ key: 'unreadable' }, { key: 'missing', n: 1 }] });
  });
});

describe('the learner\'s names in equations', () => {
  it('reads a name of theirs as the figure\'s', async () => {
    const wanted = { type: 'equation' as const, expected: ['U_q = R_i I + U_{\\mathrm{Kl}}'] };
    const context: Context = { elements: [], solution: null, aliases: { U_0: 'U_q' } };
    expect(await checkEquation(wanted, 'U_0 = R_i I + U_{\\mathrm{Kl}}', context)).toEqual({ kind: 'right' });
    expect(await checkEquation(wanted, 'U_0 = R_i I + U_{\\mathrm{Kl}}', { ...context, aliases: {} })).not.toEqual({ kind: 'right' });
  });
});
