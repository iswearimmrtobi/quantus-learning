import { expect, it } from 'vitest';
import { askedStation, givenStation, hints, modelChoice, tendencyStation, valueStation } from '@sdk/builders';
import { Random } from '@sdk/random';

it('writes help as a formula, a text or a text with its card', () => {
  expect(hints('$U$', { en: 'a', de: 'b' }, { text: { en: 'c', de: 'd' }, card: 'ohm' })).toEqual([
    { text: { en: '$U$', de: '$U$' } },
    { text: { en: 'a', de: 'b' } },
    { text: { en: 'c', de: 'd' }, card: 'ohm' },
  ]);
});

it('makes a value station with the approach as its solution and the example of its quantity', () => {
  const station = valueStation({
    id: 'i',
    title: { en: 'Current', de: 'Strom' },
    question: { en: 'Which current?', de: 'Welcher Strom?' },
    check: { part: 'R', quantity: 'current' },
    hints: ['p', 'h', '$I = \\frac{U}{R}$'],
  });
  expect(station).toMatchObject({ kind: 'A10', check: { type: 'value', part: 'R', quantity: 'current' }, placeholder: '2.5A' });
  expect(station.solution).toEqual(station.hints[2].text);
  expect(station).not.toHaveProperty('after');
});

it('shuffles the quantities of a tendency as the seed says', () => {
  const quantities = ['a', 'b', 'c', 'd'].map((id) => ({ id, symbol: id, part: 'R', quantity: 'current' as const }));
  const make = () => tendencyStation(new Random('x'), { question: { en: 'q', de: 'q' }, changes: [], quantities, hints: ['a', 'b', 'c'], solution: { en: 's', de: 's' } });
  expect(make()).toEqual(make());
  expect(make()).toMatchObject({ id: 'tendency', kind: 'A7', title: { en: 'What changes?' } });
});

it('offers on Gegeben the decoys whose letter no value has, or the symbols given', () => {
  const given = [{ id: 'U', symbol: 'U', value: '12V' }];
  const decoys = [{ id: 'U', symbol: 'U' }, { id: 'I', symbol: 'I' }];
  const station = givenStation(given, { hints: ['a', 'b', 'c'], decoys });
  expect(station.check).toEqual({ type: 'assign', symbols: [{ id: 'U', symbol: 'U' }, { id: 'I', symbol: 'I' }], items: [{ value: '12V', answers: ['U'] }] });
  expect(givenStation(given, { hints: ['a', 'b', 'c'], symbols: [{ id: 'X', symbol: 'X' }] }).check).toMatchObject({ symbols: [{ id: 'X' }] });
});

it('swaps parts for a model, its terminals following them', () => {
  const inside = [{ id: 'R', kind: 'resistor', x: 0, y: 0, rotation: 0 }] as const;
  const wire = { id: 'W', kind: 'wire', x: 0, y: 0, x2: 40, y2: 0, rotation: 0 } as const;
  const [option] = modelChoice(new Random('x'), [...inside], [{ id: 'a', part: 'R', end: 'a' } as never], [{ id: 'wire', label: { en: 'w' }, swaps: [[inside[0], wire]] }]);
  expect(option.elements).toEqual([wire]);
  expect(option.terminals).toMatchObject([{ part: 'W' }]);
});

it('asks for the quantities asked, after the stations it names', () => {
  const station = askedStation([{ id: 'x', symbol: 'x' }], { hints: ['a', 'b', 'c'], after: ['given'] });
  expect(station).toMatchObject({ id: 'asked', kind: 'A28', check: { type: 'asked', quantities: [{ id: 'x', symbol: 'x' }] }, after: ['given'] });
  expect(station).not.toHaveProperty('placeholder');
});
