import { describe, expect, it } from 'vitest';
import { checkAssign, checkChoice, checkModel, chosenModels } from './answers';
import { answerFor, emptyAnswer, ready } from '../kinds/index';
import type { Check, ModelOption, Station, Worksheet } from './model';
import { FRESH } from './state';

const value: Check = { type: 'value', part: 'R1', quantity: 'current' };
const own: Check = { type: 'own' };

describe('answers', () => {
  it('start empty and are ready once filled', () => {
    expect(ready(value, emptyAnswer(value))).toBe(false);
    expect(ready(value, '2V')).toBe(true);
    expect(ready(own, emptyAnswer(own))).toBe(false);
    expect(ready(own, { part: 'R1', quantity: 'voltage', value: '2V' })).toBe(true);
  });
});

describe('choose the model (A1)', () => {
  const options: ModelOption[] = [
    { id: 'ideal', label: { en: 'ideal' }, elements: [{ id: 'V1', kind: 'voltageSource', x: 0, y: 0, rotation: 0 }], right: true },
    { id: 'current', label: { en: 'current' }, elements: [{ id: 'I1', kind: 'currentSource', x: 0, y: 0, rotation: 0 }], why: { en: 'no' } },
    { id: 'none', label: { en: 'none' }, elements: [] },
  ];
  const station: Station = {
    id: 'model',
    kind: 'A1',
    title: { en: '' },
    question: { en: '' },
    check: { type: 'model', frame: 'source', options },
    hints: [{ text: { en: '' } }, { text: { en: '' } }, { text: { en: '' } }],
    solution: { en: '' },
  };
  const sheet = { parts: [{ title: { en: '' }, stations: [station] }], further: [] } as unknown as Worksheet;

  it('takes the right option and explains a wrong one', () => {
    expect(checkModel(options, 'ideal')).toEqual({ kind: 'right' });
    expect(checkModel(options, 'current')).toEqual({ kind: 'explained', why: [{ en: 'no' }], missing: false });
    expect(checkModel(options, 'none')).toEqual({ kind: 'explained', why: [], missing: false });
  });

  it('fills the frame with the option checked, and with the right one once done', () => {
    expect(chosenModels(sheet, {}).size).toBe(0);
    expect(chosenModels(sheet, { model: { ...FRESH, answer: 'current' } }).get('source')?.id).toBe('current');
    expect(chosenModels(sheet, { model: { ...FRESH, answer: 'current', solutionShown: true } }).get('source')?.id).toBe('ideal');
  });
});

describe('assign given values (A5)', () => {
  const items = [
    { value: '100\\,\\mathrm{V}', answers: ['Uq'] },
    { value: '1\\,\\mathrm{k\\Omega}', answers: ['R1', 'R2'] },
  ];
  const assign: Check = { type: 'assign', symbols: [], items };

  it('is ready once every value has a symbol', () => {
    expect(ready(assign, emptyAnswer(assign))).toBe(false);
    expect(ready(assign, { 0: 'Uq' })).toBe(false);
    expect(ready(assign, { 0: 'Uq', 1: 'R1' })).toBe(true);
  });

  it('takes any symbol a value may go to, and names the wrong ones', () => {
    expect(checkAssign(items, { 0: 'Uq', 1: 'R2' })).toEqual({ kind: 'right' });
    expect(checkAssign(items, { 0: 'R1', 1: 'R2' })).toEqual({ kind: 'some', wrong: ['0'] });
    expect(checkAssign(items, { 0: 'R1', 1: 'Uq' })).toEqual({ kind: 'some', wrong: ['0', '1'] });
  });
});

describe('concept question (A6)', () => {
  const options = [
    { id: 'a', text: { en: 'a' }, right: true },
    { id: 'b', text: { en: 'b' }, right: true },
    { id: 'c', text: { en: 'c' }, why: { en: 'not c' } },
  ];

  it('takes the right options, all of them', () => {
    expect(ready({ type: 'choice', options }, [])).toBe(false);
    expect(checkChoice(options, ['a', 'b'])).toEqual({ kind: 'right' });
    expect(checkChoice(options, ['a'])).toEqual({ kind: 'explained', why: [], missing: true });
  });

  it('explains each wrong option chosen', () => {
    expect(checkChoice(options, ['a', 'b', 'c'])).toEqual({ kind: 'explained', why: [{ en: 'not c' }], missing: false });
    expect(checkChoice(options, ['c'])).toEqual({ kind: 'explained', why: [{ en: 'not c' }], missing: false });
  });
});

describe('answerFor', () => {
  it('starts a drawing from the draft kept, else from the drawing it goes on from', () => {
    const start = { elements: [{ id: 'U1', kind: 'voltageSource' as const, x: 0, y: 0, rotation: 0 }], frames: [] };
    const draft = { elements: [...start.elements, { id: 'R1', kind: 'resistor' as const, x: 60, y: 0, rotation: 0 }], frames: [] };
    const check = { type: 'draw' as const, circuit: [], frames: [], palette: [], start };
    expect(answerFor(check, null)).toBe(start);
    expect(answerFor(check, draft)).toBe(draft);
  });

  it('keeps a saved answer of the kind the check takes, else starts empty', () => {
    const typed = { type: 'given' as const, items: [] };
    expect(answerFor(typed, ['U = 1V'])).toEqual(['U = 1V']);
    expect(answerFor(typed, { 0: 'u' })).toEqual(['']);
    expect(answerFor(typed, null)).toEqual(['']);
    expect(answerFor({ type: 'assign', symbols: [], items: [] }, ['U = 1V'])).toEqual({});
  });
});
