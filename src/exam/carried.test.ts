import { describe, expect, it } from 'vitest';
import { FRESH, type StationState } from '../worksheet/state';
import type { Worksheet } from '../worksheet/model';
import { carriedChanges } from './carried';
import type { Exam } from '@sdk/exam';

const sheet = { id: 's', family: 'B6', parts: [], further: [] } as unknown as Worksheet;

const exam: Exam = {
  id: 'exam',
  title: { en: 'Exam' },
  scenario: { en: '' },
  parts: [
    { letter: 'a', task: { en: '' }, worksheet: sheet },
    { letter: 'b', task: { en: '' }, worksheet: sheet, carries: [{ from: 0, station: 'load', element: 'RL', field: 'r' }] },
    {
      letter: 'c',
      task: { en: '' },
      worksheet: sheet,
      carries: [
        { from: 0, station: 'inner', element: 'R2', field: 'r' },
        { from: 0, station: 'load', element: 'R3', field: 'r' },
      ],
    },
  ],
};

const answered = (answer: string, kind: string, more: Partial<StationState> = {}): StationState =>
  ({ ...FRESH, answer, verdict: { kind }, tries: kind === 'right' ? 0 : 1, solved: kind === 'right', ...more }) as StationState;

describe('carriedChanges', () => {
  it('puts a wrong earlier result into the later part’s circuit', () => {
    const carried = carriedChanges(exam, 1, [{ load: answered('2,5 Ω', 'wrong') }]);
    expect(carried).toEqual({ changes: [{ part: 'RL', set: { r: '2{,}5 Ω' } }], from: ['a'] });
  });

  it('carries nothing for a result right, not given, or not a value', () => {
    expect(carriedChanges(exam, 1, [{ load: answered('2.5Ohm', 'right') }])).toBeNull();
    expect(carriedChanges(exam, 1, [{}])).toBeNull();
    expect(carriedChanges(exam, 1, [undefined])).toBeNull();
    expect(carriedChanges(exam, 1, [{ load: answered('2.5', 'noUnit') }])).toBeNull();
    expect(carriedChanges(exam, 1, [{ load: answered('2.5A', 'dimension') }])).toBeNull();
    expect(carriedChanges(exam, 1, [{ load: answered('2.5 Ohm', 'wrong', { solutionShown: true }) }])).toBeNull();
    expect(carriedChanges(exam, 0, [{ load: answered('2.5Ohm', 'wrong') }])).toBeNull();
  });

  it('carries each wrong result of several, naming the part once', () => {
    const carried = carriedChanges(exam, 2, [{ inner: answered('30mOhm', 'prefix'), load: answered('2.5Ohm', 'wrong') }]);
    expect(carried?.changes.map((c) => c.part)).toEqual(['R2', 'R3']);
    expect(carried?.from).toEqual(['a']);
  });
});
