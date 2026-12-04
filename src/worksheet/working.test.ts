import { describe, expect, it } from 'vitest';
import type { EditorElement } from '@quantus/circuit/model';
import { checkComponent, checkOrder, givenChanged, rightComponent, sketchWrong } from './answers';
import { emptyAnswer, ready } from '../kinds/index';
import type { Check } from './model';

const fuse: Check<'component'> = {
  type: 'component',
  options: [10, 13, 16, 20].map((a) => ({ id: `F${a}`, label: { en: `${a}\\,\\mathrm{A}` }, value: a })),
  min: 11.5,
  max: 16,
  best: 'smallest',
  why: { low: { en: 'trips' }, high: { en: 'cable' }, best: { en: 'smaller' } },
};

describe('A21 choose a component', () => {
  it('takes the best of those that meet the requirement', () => {
    expect(checkComponent(fuse, 'F13')).toEqual({ kind: 'right' });
    expect(rightComponent(fuse)?.id).toBe('F13');
  });
  it('says why another is not it', () => {
    expect(checkComponent(fuse, 'F10')).toEqual({ kind: 'component', why: { en: 'trips' } });
    expect(checkComponent(fuse, 'F20')).toEqual({ kind: 'component', why: { en: 'cable' } });
    expect(checkComponent(fuse, 'F16')).toEqual({ kind: 'component', why: { en: 'smaller' } });
  });
  it('takes any that meets it without a best', () => {
    expect(checkComponent({ ...fuse, best: undefined }, 'F16')).toEqual({ kind: 'right' });
  });
});

const steps: Check<'order'> = {
  type: 'order',
  steps: ['a', 'b', 'c', 'd'].map((id) => ({ id, text: { en: id } })),
  free: [['b', 'c']],
  start: ['d', 'c', 'b', 'a'],
};

describe('A23 order the steps', () => {
  it('starts from the order shown, and is ready to check', () => {
    expect(emptyAnswer(steps)).toEqual(['d', 'c', 'b', 'a']);
    expect(ready(steps, ['d', 'c', 'b', 'a'])).toBe(true);
  });
  it('takes the order, with a free pair either way round', () => {
    expect(checkOrder(steps, ['a', 'b', 'c', 'd'])).toEqual({ kind: 'right' });
    expect(checkOrder(steps, ['a', 'c', 'b', 'd'])).toEqual({ kind: 'right' });
  });
  it('names the steps out of place', () => {
    expect(checkOrder(steps, ['a', 'b', 'd', 'c'])).toEqual({ kind: 'some', wrong: ['d', 'c'] });
    expect(checkOrder(steps, ['b', 'a', 'c', 'd'])).toEqual({ kind: 'some', wrong: ['b', 'a'] });
  });
});

describe('A15 build the circuit', () => {
  const source: EditorElement = { id: 'V1', kind: 'voltageSource', u: '12V', x: 0, y: 0, rotation: 1 };
  it('notices a part the task gave taken away or changed, not moved', () => {
    expect(givenChanged([source], [{ ...source, x: 100, rotation: 3 }])).toBeNull();
    expect(givenChanged([source], [])).toBe('V1');
    expect(givenChanged([source], [{ ...source, u: '9V' }])).toBe('V1');
  });
});

describe('A20 sketch a graph', () => {
  it('starts each point in the middle of the y-axis', () => {
    const sketch: Check = { type: 'sketch', plot: { latex: 'x', x: { symbol: 'x', unit: 'm', min: 0, max: 1 }, y: { symbol: 'y', unit: 'm', min: 0, max: 10 } }, xs: [0, 1], tolerance: 0.1 };
    expect(emptyAnswer(sketch)).toEqual({ 0: '5', 1: '5' });
  });
  it('takes points within the tolerance of the y-range', () => {
    expect(sketchWrong([1, 2, 4], [1.2, 2, 3], 0.05, 10)).toEqual(['2']);
    expect(sketchWrong([1], [NaN], 0.05, 10)).toEqual(['0']);
  });
});
