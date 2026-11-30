import { describe, expect, it } from 'vitest';
import type { Localized } from '../texts';
import type { Station } from '../worksheet/model';
import { WORKSHEETS } from '.';

/** Every station, with what replaces it on smaller devices. */
const stationsOf = (stations: Station[]): Station[] => stations.flatMap((s) => [s, ...(s.instead ? stationsOf([s.instead]) : [])]);

describe.each(WORKSHEETS.map((w) => [w.id, w] as const))('%s', (_, worksheet) => {
  const stations = stationsOf([...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further]);
  const cards = new Set(worksheet.cards.map((c) => c.id));

  it('gives stations unique ids and builds only on stations that exist', () => {
    const ids = stations.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const station of stations) for (const id of station.after ?? []) expect(ids, station.id).toContain(id);
  });

  it('links only info cards it has', () => {
    const linked = [...stations.flatMap((s) => [...(s.cards ?? []), ...s.hints.flatMap((h) => (h.card ? [h.card] : []))]), ...Object.values(worksheet.frameCards ?? {})];
    for (const id of linked) expect(cards, id).toContain(id);
    for (const frame of Object.keys(worksheet.frameCards ?? {})) expect(worksheet.frames.map((f) => f.id)).toContain(frame);
  });

  it('asks only for parts of its circuit', () => {
    const parts = worksheet.circuit.map((e) => e.id);
    for (const station of stations) if (station.check.type === 'value' && station.check.part) expect(parts, station.id).toContain(station.check.part);
  });

  it('has every text in English and German', () => {
    const texts: Localized[] = [
      worksheet.title,
      worksheet.intro,
      worksheet.scenario,
      worksheet.caption,
      ...worksheet.tasks,
      ...worksheet.given.map((g) => g.label),
      ...worksheet.frames.map((f) => f.label),
      ...worksheet.parts.map((p) => p.title),
      ...stations.flatMap((s) => [s.title, s.question, s.solution, ...s.hints.map((h) => h.text), ...(s.caption ? [s.caption] : [])]),
      ...worksheet.cards.flatMap((c) => [c.title, ...c.body]),
    ];
    for (const text of texts) {
      expect(text.en.trim(), JSON.stringify(text)).not.toBe('');
      expect(text.de?.trim(), JSON.stringify(text)).toBeTruthy();
    }
  });
});
