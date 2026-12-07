import { makeSheet } from './worksheet/sheet';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLIPS, clipUrl } from './clips';
import { clipsOf } from './kinds/index';
import { ELECTRICAL } from '../content/electrical/subject';
import { lessonsOf } from './subjects';

const LESSONS = lessonsOf(ELECTRICAL);

describe('the clips "Zeig mir, wie"', () => {
  it('are recorded for every language and theme', () => {
    for (const clip of Object.values(CLIPS))
      for (const language of ['en', 'de'])
        for (const theme of ['light', 'dark'] as const) {
          const file = `public/${clipUrl(clip, language, theme, '')}`;
          expect(existsSync(file), file).toBe(true);
        }
  });

  it('open in a popup where they show more than the station', () => {
    const script = readFileSync('scripts/record-clips.mjs', 'utf8');
    const regions = new Map([...script.matchAll(/id: '([\w-]+)',[^]*?region: ([^\n]+),\n/g)].map(([, id, region]) => [id, region]));
    for (const clip of Object.values(CLIPS)) {
      expect(regions.has(clip.id), clip.id).toBe(true);
      expect(clip.wide ?? false, clip.id).toBe(regions.get(clip.id) !== "'station'");
    }
  });

  it('show something for every station the Einführung asks, but plain choices (A6, A7, A8) and conversions (A14)', () => {
    for (const lesson of LESSONS.filter((l) => l.family.startsWith('T'))) {
      const worksheet = makeSheet(lesson, 'clips', lesson.given[0].id);
      for (const station of [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further])
        if (!['A6', 'A7', 'A8', 'A14'].includes(station.kind) && station.check.type !== 'assign') expect(clipsOf(station).length, `${lesson.id} ${station.id}`).toBeGreaterThan(0);
    }
  });

  it('a station names only clips there are', () => {
    for (const lesson of LESSONS) {
      const worksheet = makeSheet(lesson, 'clips', lesson.given[0].id);
      for (const station of [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further])
        for (const id of station.clips ?? []) expect(CLIPS[id], `${lesson.id} ${station.id}: ${id}`).toBeDefined();
    }
  });
});
