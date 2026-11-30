import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { expectedOf, tendencies, type Context } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import type { Localized } from '../texts';
import { withRightModels } from '../worksheet/answers';
import type { Station } from '../worksheet/model';
import { WORKSHEETS } from '.';

beforeAll(loadEngineForTests);


/** The texts of a station's check: its options and why they are wrong. */
const checkTexts = ({ check }: Station): Localized[] => {
  switch (check.type) {
    case 'model':
      return check.options.flatMap((o) => [o.label, ...(o.why ? [o.why] : [])]);
    case 'assign':
      return check.items.flatMap((i) => (i.note ? [i.note] : []));
    case 'choice':
      return check.options.flatMap((o) => [o.text, ...(o.why ? [o.why] : [])]);
    default:
      return [];
  }
};

/** Every station, with what replaces it on smaller devices. */
const stationsOf = (stations: Station[]): Station[] => stations.flatMap((s) => [s, ...(s.instead ? stationsOf([s.instead]) : [])]);

/** A sample of seeds: every worksheet drawn from them must hold what these tests ask. */
const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];

/** Every worksheet drawn from the seeds, in every variant of what is given. */
const DRAWN = WORKSHEETS.flatMap((g) => g.given.flatMap((v) => SEEDS.map((seed) => [`${g.id} ?seed=${seed}&given=${v.id}`, g.make(new Random(seed), v.id)] as const)));

describe.each(DRAWN)('%s', (_, worksheet) => {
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
    // A part may also come with a model chosen into the figure (A1).
    const models = stations.flatMap((s) => (s.check.type === 'model' ? s.check.options.flatMap((o) => o.elements) : []));
    const parts = [...worksheet.circuit, ...models].map((e) => e.id);
    for (const station of stations) {
      const { check } = station;
      const asked = check.type === 'value' ? (check.part ? [check.part] : []) : check.type === 'tendency' ? check.quantities.map((q) => q.part) : [];
      const changed = check.type === 'value' || check.type === 'tendency' ? (check.changes ?? []).map((c) => c.part) : [];
      for (const part of [...asked, ...changed]) expect(parts, station.id).toContain(part);
    }
  });

  it('answers a variation (A22) as a concept question, a tendency or a value', () => {
    for (const station of stations) if (station.kind === 'A22') expect(['choice', 'tendency', 'value'], station.id).toContain(station.check.type);
  });

  it('fills only placeholder frames it has, with one right model each', () => {
    for (const station of stations) {
      if (station.check.type !== 'model') continue;
      const frame = worksheet.frames.find((f) => f.id === (station.check as { frame: string }).frame);
      expect(frame?.closed && frame.members.length === 0, station.id).toBe(true);
      expect(station.check.options.filter((o) => o.right)).toHaveLength(1);
    }
  });

  it('has a right option in every question, one unless several may be chosen, and explains every wrong one', () => {
    for (const station of stations) {
      if (station.check.type !== 'choice') continue;
      const right = station.check.options.filter((o) => o.right);
      expect(right.length, station.id).toBeGreaterThan(0);
      if (!station.check.multiple) expect(right, station.id).toHaveLength(1);
      for (const option of station.check.options) if (!option.right) expect(option.why, `${station.id} ${option.id}`).toBeTruthy();
    }
  });

  it('assigns values only to symbols it offers', () => {
    for (const station of stations) {
      if (station.check.type !== 'assign') continue;
      const symbols = station.check.symbols.map((s) => s.id);
      for (const item of station.check.items) for (const id of item.answers) expect(symbols, station.id).toContain(id);
    }
  });

  it('solves, and every value and tendency asked for comes out of the solution', async () => {
    const elements = withRightModels(worksheet);
    const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
    expect(solution.error).toBeFalsy();
    const context: Context = { elements, solution };
    for (const station of stations) {
      const { check } = station;
      if (check.type === 'value') {
        const value = await expectedOf(check, context);
        expect(value?.value, station.id).toBeTruthy();
        expect(Number.isFinite(Number(value!.value)), station.id).toBe(true);
      }
      if (check.type === 'tendency') expect(await tendencies(check, context), station.id).not.toBeNull();
    }
  });

  it('has every text in English and German', () => {
    const texts: Localized[] = [
      worksheet.title,
      worksheet.intro,
      worksheet.scenario,
      worksheet.caption,
      ...worksheet.tasks,
      ...worksheet.frames.map((f) => f.label),
      ...worksheet.parts.map((p) => p.title),
      ...stations.flatMap((s) => [s.title, s.question, s.solution, ...s.hints.map((h) => h.text), ...(s.caption ? [s.caption] : []), ...checkTexts(s)]),
      ...worksheet.cards.flatMap((c) => [c.title, ...c.body]),
    ];
    for (const text of texts) {
      expect(text.en.trim(), JSON.stringify(text)).not.toBe('');
      expect(text.de?.trim(), JSON.stringify(text)).toBeTruthy();
    }
  });
});

it('lists one worksheet per family, in the order of the catalogue', () => {
  const numbers = WORKSHEETS.map((w) => Number(w.family.slice(1)));
  expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
  expect(new Set(numbers).size).toBe(numbers.length);
});

describe.each(WORKSHEETS.map((g) => [g.id, g] as const))('%s, drawn', (_, generator) => {
  it('draws the same task from the same seed', () => {
    for (const { id } of generator.given)
      for (const seed of SEEDS) expect(JSON.stringify(generator.make(new Random(seed), id)), seed).toBe(JSON.stringify(generator.make(new Random(seed), id)));
  });

  it('names every variant of what is given in English and German, each once', () => {
    expect(generator.given.length).toBeGreaterThan(0);
    expect(new Set(generator.given.map((v) => v.id)).size).toBe(generator.given.length);
    for (const { label } of generator.given) expect(label.de?.trim() && label.en.trim()).toBeTruthy();
  });
});
