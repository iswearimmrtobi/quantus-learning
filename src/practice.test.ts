import { makeSheet } from './worksheet/sheet';
import { describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import type { Worksheet } from './worksheet/model';
import { practice, PRACTICE_STATIONS } from './practice';
import { WORKSHEETS } from '../content/electrical/subject';

const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];
const stationsOf = (worksheet: Worksheet) => [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further];

describe('Gemischte Übung', () => {
  it('draws from the families given only', () => {
    const from = WORKSHEETS.filter((w) => ['B1', 'B4'].includes(w.family));
    for (const seed of SEEDS) expect(['B1', 'B4']).toContain(practice(from).make(new Random(seed), 'any').family);
  });

  it('gives the same sheet for the same seed', () => {
    expect(practice(WORKSHEETS).make(new Random('x'), 'any')).toEqual(practice(WORKSHEETS).make(new Random('x'), 'any'));
  });

  describe.each(WORKSHEETS.map((w) => [w.family, w] as const))('from %s', (_, lesson) => {
    it('keeps a few stations, what they build on, and the models of the figure', () => {
      for (const seed of SEEDS) {
        const full = makeSheet(lesson, seed, lesson.given[0].id);
        const sheet = practice([lesson]).make(new Random(seed), 'any');
        const kept = stationsOf(sheet);
        const ids = kept.map((s) => s.id);
        const models = stationsOf(full).filter((s) => s.check.type === 'model');
        // Neither empty nor the whole sheet, if it has more to draw from.
        expect(kept.length - models.length).toBeGreaterThan(0);
        if (stationsOf(full).length > PRACTICE_STATIONS * 3) expect(kept.length).toBeLessThan(stationsOf(full).length);
        for (const station of kept) for (const id of station.after ?? []) expect(ids, `${seed}: ${station.id}`).toContain(id);
        for (const model of models) expect(ids).toContain(model.id);
        expect(sheet.parts.every((part) => part.stations.length > 0)).toBe(true);
      }
    });
  });
});
