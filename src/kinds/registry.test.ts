import { describe, expect, it } from 'vitest';
import { EXAMS } from '../../content/electrical/exams/index';
import { makeExam, makeSheet } from '../worksheet/sheet';
import { drawStation } from '../worksheet/draw';
import { circuitOf } from '@sdk/model';
import type { Station } from '../worksheet/model';
import { ELECTRICAL } from '../../content/electrical/subject';
import { lessonsOf } from '../subjects';
import { KINDS } from './index';

/** Every station of every lesson and exam, a replacement too. */
function allStations(): Station[] {
  const sheets = [
    ...lessonsOf(ELECTRICAL).flatMap((lesson) => lesson.given.map((variant) => makeSheet(lesson, '1', variant.id))),
    ...EXAMS.flatMap((exam) => makeExam(exam, '1').parts.map((part) => part.worksheet)),
  ];
  return sheets
    .flatMap((sheet) => [...sheet.parts.flatMap((p) => p.stations), ...sheet.further, ...(circuitOf(sheet) ? [drawStation(sheet)] : [])])
    .flatMap((s) => [s, ...(s.instead ? [s.instead] : [])]);
}

describe('the station kinds', () => {
  it('are each registered under the type of their check, with a code of the catalogue', () => {
    for (const [type, kind] of Object.entries(KINDS)) {
      expect(kind.type).toBe(type);
      expect(kind.code).toMatch(/^A\d+$/);
    }
  });

  it('come from their first level as the station kinds did: Gesucht from 2, drawing from 3', () => {
    const from = Object.fromEntries(Object.values(KINDS).flatMap((kind) => (kind.fromLevel ? [[kind.code, kind.fromLevel]] : [])));
    expect(from).toEqual({ A28: 2, A27: 3 });
    // Every station with a check that has a first level is of that kind, and only those.
    for (const station of allStations()) {
      const kind = KINDS[station.check.type];
      if (kind.fromLevel || from[station.kind]) expect(station.kind, station.id).toBe(kind.code);
    }
  });
});
