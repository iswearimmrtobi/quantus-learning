import { makeSheet } from '@app/worksheet/sheet';
import { describe, expect, it } from 'vitest';
import { DRAW_ID } from '@app/worksheet/draw';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import { INTRODUCTION } from '../subject';

describe.each(INTRODUCTION.map((l) => [l.id, l] as const))('%s spotlights', (_, lesson) => {
  const worksheet = makeSheet(lesson, 'spots', lesson.given[0].id);
  const ids = slotsOf(layOut(worksheet, 'desktop', viewOf(worksheet.level!))).map((slot) => slot.id);

  it('light up stations the sheet shows, each with something to say in both languages', () => {
    expect(Object.keys(worksheet.spotlights ?? {}).length).toBeGreaterThan(0);
    for (const [id, spotlights] of Object.entries(worksheet.spotlights ?? {})) {
      expect(ids, id).toContain(id);
      for (const { text } of spotlights) expect(text.en.trim() && text.de?.trim(), id).toBeTruthy();
    }
  });

  it('point to the next station only once the open one is done', () => {
    for (const spotlights of Object.values(worksheet.spotlights ?? {}))
      for (const spotlight of spotlights) if (spotlight.place === 'next') expect(spotlight.from).toBe('done');
  });

  it('draw the circuit first only where the level asks for it', () => {
    if (worksheet.spotlights?.[DRAW_ID]) expect(worksheet.level).toBeGreaterThanOrEqual(3);
  });
});
