import { makeSheet } from '@app/worksheet/sheet';
import { describe, expect, it } from 'vitest';
import { DRAW_ID } from '@app/worksheet/draw';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import type { Subject } from '@sdk/subject';
import { introductionOf } from '@app/subjects';

/** The Einführung of every subject: the shared T1 and T2, then each pack's own. */
const SUBJECTS = Object.values(import.meta.glob<Subject>('../../content/*/subject.ts', { eager: true, import: 'default' }));
const LESSONS = [...new Set(SUBJECTS.flatMap(introductionOf))];

describe.each(LESSONS.map((l) => [l.id, l] as const))('%s spotlights', (_, lesson) => {
  const worksheet = makeSheet(lesson, 'spots', lesson.given[0].id);
  const ids = slotsOf(layOut(worksheet, 'desktop', viewOf(worksheet.level!))).map((slot) => slot.id);

  it('light up stations the sheet shows', () => {
    // What they say is in the lesson's languages: src/test/languages.test.ts.
    expect(Object.keys(worksheet.spotlights ?? {}).length).toBeGreaterThan(0);
    for (const id of Object.keys(worksheet.spotlights ?? {})) expect(ids, id).toContain(id);
  });

  it('point to the next station only once the open one is done', () => {
    for (const spotlights of Object.values(worksheet.spotlights ?? {}))
      for (const spotlight of spotlights) if (spotlight.place === 'next') expect(spotlight.from).toBe('done');
  });

  it('draw the circuit first only where the level asks for it', () => {
    if (worksheet.spotlights?.[DRAW_ID]) expect(worksheet.level).toBeGreaterThanOrEqual(3);
  });
});
