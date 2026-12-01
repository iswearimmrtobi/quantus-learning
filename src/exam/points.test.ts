import { describe, expect, it } from 'vitest';
import type { Station } from '../worksheet/model';
import { FRESH, type Slot, type StationState } from '../worksheet/state';
import { examProtocolText, partPoints, stationPoints } from './points';

const state = (more: Partial<StationState>): StationState => ({ ...FRESH, ...more });
const slot = (id: string, number: number, kind: Station['kind'] = 'A10'): Slot => ({ id, number, station: { id, kind, title: { en: id } } as Station });

describe('stationPoints', () => {
  it('gives 2 for right the first time, 1 for right later, none otherwise', () => {
    expect(stationPoints(state({ solved: true }))).toBe(2);
    expect(stationPoints(state({ solved: true, tries: 1 }))).toBe(1);
    expect(stationPoints(state({ solved: true, tries: 4 }))).toBe(1);
    expect(stationPoints(state({ tries: 2 }))).toBe(0);
    expect(stationPoints(state({ solved: true, solutionShown: true }))).toBe(0);
    expect(stationPoints(state({ solutionShown: true }))).toBe(0);
    expect(stationPoints(undefined)).toBe(0);
  });
});

describe('partPoints', () => {
  const slots = [slot('given', 1, 'A5'), slot('inner', 2), slot('own', 3, 'A11'), { id: 'build', number: 4, station: null }, slot('load', 5)];

  it('adds up the stations shown, not one’s own result or a station skipped', () => {
    const points = partPoints('a', slots, { given: state({ solved: true }), inner: state({ solved: true, tries: 1 }), own: state({ solved: true }), load: state({ solutionShown: true }) }, (s) => s.id);
    expect(points).toEqual({
      letter: 'a',
      earned: 3,
      max: 6,
      done: 3,
      rows: [
        { number: 1, title: 'given', points: 2 },
        { number: 2, title: 'inner', points: 1 },
        { number: 5, title: 'load', points: 0 },
      ],
    });
  });

  it('starts at none', () => {
    expect(partPoints('b', slots, undefined, (s) => s.id)).toMatchObject({ earned: 0, max: 6, done: 0 });
  });
});

describe('examProtocolText', () => {
  it('writes each part, its stations and the total', () => {
    const t = (key: string, values: Record<string, string> = {}) => `${key} ${Object.entries(values).map(([k, v]) => `${k}=${v}`).join(' ')}`;
    const a = partPoints('a', [slot('inner', 1)], { inner: state({ solved: true }) }, () => '$R_i$');
    const b = partPoints('b', [slot('current', 1)], {}, () => 'I');
    expect(examProtocolText('Motorhome', [a, b], t)).toBe(
      [
        'Motorhome',
        'exam.protocol.part letter=a earned=2 max=2',
        'exam.protocol.row number=1 title=R_i points=2 max=2',
        'exam.protocol.part letter=b earned=0 max=2',
        'exam.protocol.row number=1 title=I points=0 max=2',
        'exam.protocol.total earned=2 max=4',
      ].join('\n'),
    );
  });
});
