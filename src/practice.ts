import type { Random } from '@sdk/random';
import { text } from '@sdk/text';
import type { Station, Worksheet, WorksheetGenerator } from './worksheet/model';

/** The lesson id of the "Gemischte Übung". */
export const PRACTICE_ID = 'practice';

/** Stations drawn for a practice sheet, besides the ones they build on. */
export const PRACTICE_STATIONS = 4;

/**
 * "Gemischte Übung": a short worksheet drawn from the families `from` (those done). The seed
 * picks a family and draws its worksheet; of that, a few stations are kept, with every station
 * they build on and the models that complete the figure (A1), in the worksheet's order.
 */
export function practice(from: WorksheetGenerator[]): WorksheetGenerator {
  return {
    id: PRACTICE_ID,
    family: 'B',
    title: { en: 'Mixed practice', de: 'Gemischte Übung' },
    summary: { en: 'A few stations from the topics you have done.', de: 'Ein paar Stationen aus den Themen, die du schon kannst.' },
    given: [{ id: 'any', label: { en: 'Any', de: 'Beliebig' } }],
    make: (random: Random) => {
      const lesson = random.pick(from);
      return practiceSheet(lesson.make(random, random.pick(lesson.given).id), random);
    },
  };
}

/** `worksheet` with `PRACTICE_STATIONS` of its stations drawn, and what they need. */
export function practiceSheet(worksheet: Worksheet, random: Random): Worksheet {
  const all = [...worksheet.parts.flatMap((part) => part.stations), ...worksheet.further];
  const kept = new Set<string>();
  const keep = (station: Station) => {
    if (kept.has(station.id)) return;
    kept.add(station.id);
    for (const id of station.after ?? []) {
      const before = all.find((s) => s.id === id);
      if (before) keep(before);
    }
  };
  // A model chosen fills a frame of the figure: without it the circuit is not complete.
  const models = all.filter((s) => s.check.type === 'model');
  models.forEach(keep);
  random
    .shuffle(all.filter((s) => !models.includes(s)))
    .slice(0, PRACTICE_STATIONS)
    .forEach(keep);
  const only = (stations: Station[]) => stations.filter((s) => kept.has(s.id));
  return {
    ...worksheet,
    title: { en: `Mixed practice: ${text(worksheet.title, 'en')}`, de: `Gemischte Übung: ${text(worksheet.title, 'de')}` },
    parts: worksheet.parts.map((part) => ({ ...part, stations: only(part.stations) })).filter((part) => part.stations.length),
    further: only(worksheet.further),
  };
}
