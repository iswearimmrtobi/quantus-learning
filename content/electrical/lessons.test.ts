import { makeExam, makeSheet } from '@app/worksheet/sheet';
import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { checkBuild, curveAt, expectedOf, tendencies, type Context } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import type { Localized } from '@app/texts';
import { checkOrder, rightComponent, withRightModels } from '@app/worksheet/answers';
import { namesOf, type Station } from '@app/worksheet/model';
import { plainName } from '@app/worksheet/lines';
import { figureNames } from '@app/worksheet/names';
import { ELECTRICAL, INTRODUCTION, LESSONS, WORKSHEETS } from './subject';
import { EXAMS } from './exams/index';
import { expectDrawnValuesStated, expectLevelsRight } from '@app/test/family-tests';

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
    case 'component':
      return [...check.options.map((o) => o.label), check.why.low, check.why.high, ...(check.why.best ? [check.why.best] : [])];
    case 'order':
      return check.steps.map((s) => s.text);
    case 'build':
      return check.requirements.map((r) => r.text);
    default:
      return [];
  }
};

/** Every station, with what replaces it on smaller devices. */
const stationsOf = (stations: Station[]): Station[] => stations.flatMap((s) => [s, ...(s.instead ? stationsOf([s.instead]) : [])]);

/** A sample of seeds: every worksheet drawn from them must hold what these tests ask. */
const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];

/** Every worksheet drawn from the seeds, in every variant of what is given, and every part of every exam. */
const DRAWN = [
  ...LESSONS.flatMap((g) => g.given.flatMap((v) => SEEDS.map((seed) => [`${g.id} ?seed=${seed}&given=${v.id}`, makeSheet(g, seed, v.id)] as const))),
  ...EXAMS.flatMap((e) => SEEDS.flatMap((seed) => makeExam(e, seed).parts.map((p) => [`exam ${e.id} ?seed=${seed} ${p.letter})`, p.worksheet] as const))),
];

describe.each(DRAWN)('%s', (_, worksheet) => {
  const stations = stationsOf([...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further]);
  const cards = new Set(worksheet.cards.map((c) => c.id));

  it('gives stations unique ids and builds only on stations that exist', () => {
    // A station offered instead takes the place, and the id, of the one it replaces.
    const ids = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].map((s) => s.id);
    for (const station of stations) expect(ids, station.id).toContain(station.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const station of stations) for (const id of station.after ?? []) expect(ids, station.id).toContain(id);
  });

  it('names each quantity of Gegeben first as the figure does, no name twice', () => {
    for (const { check } of stations) {
      if (check.type !== 'assign') continue;
      for (const named of check.symbols) expect(namesOf(named)[0]).toBe(named.symbol);
      const all = check.symbols.flatMap(namesOf);
      expect(new Set(all).size, all.join(' ')).toBe(all.length);
    }
  });

  // The Einführung teaches one thing at a time: Gegeben and Gesucht only where they are its topic.
  it.skipIf(worksheet.family.startsWith('T'))('asks what is given and what is asked', () => {
    expect(stations.some((s) => s.check.type === 'assign')).toBe(true);
    expect(stations.some((s) => s.check.type === 'asked')).toBe(true);
  });

  it('gives on Gegeben only values the text has, as it writes them', () => {
    for (const { check } of stations) {
      if (check.type !== 'assign') continue;
      for (const item of check.items) {
        const value = typeof item.value === 'string' ? { en: item.value, de: item.value } : item.value;
        expect(worksheet.scenario.en, value.en).toContain(value.en);
        expect(worksheet.scenario.de, value.de).toContain(value.de ?? value.en);
      }
    }
  });

  it('names a quantity on Gegeben and Gesucht under one key: one name, one key', () => {
    const named = stations.flatMap(({ check }) => (check.type === 'assign' ? check.symbols : check.type === 'asked' ? check.quantities : check.type === 'given' ? check.items.map((i) => ({ id: i.id, symbol: i.names[0] })) : []));
    for (const a of named)
      for (const b of named) {
        if (a.id === b.id) expect(plainName(b.symbol), a.id).toBe(plainName(a.symbol));
        else expect(plainName(b.symbol), `${a.id} and ${b.id}`).not.toBe(plainName(a.symbol));
      }
  });

  it('writes \\sym{key} only for quantities the sheet names', () => {
    const names = figureNames(worksheet);
    const texts = stations.flatMap((s) => [s.title, s.question, s.solution, ...s.hints.map((h) => h.text), ...checkTexts(s)]);
    for (const text of texts) for (const value of Object.values(text)) for (const [, key] of value.matchAll(/\\sym\{(\w+)\}/g)) expect(names, value).toHaveProperty(key);
  });

  it('draws only values the text gives: every other part is open', async () => {
    await expectDrawnValuesStated(worksheet);
  });

  it('checks as right on the higher levels: Gegeben and Gesucht typed, the circuit drawn', async () => {
    await expectLevelsRight(worksheet);
  });

  it('links only info cards it has', () => {
    const linked = [...stations.flatMap((s) => [...(s.cards ?? []), ...s.hints.flatMap((h) => (h.card ? [h.card] : []))]), ...Object.values(worksheet.figure!.frameCards ?? {})];
    for (const id of linked) expect(cards, id).toContain(id);
    for (const frame of Object.keys(worksheet.figure!.frameCards ?? {})) expect(worksheet.figure!.frames.map((f) => f.id)).toContain(frame);
  });

  it('asks only for parts of its circuit', () => {
    // A part may also come with a model chosen into the figure (A1).
    const models = stations.flatMap((s) => (s.check.type === 'model' ? s.check.options.flatMap((o) => o.elements) : []));
    const parts = [...worksheet.figure!.circuit, ...models].map((e) => e.id);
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
      const frame = worksheet.figure!.frames.find((f) => f.id === (station.check as { frame: string }).frame);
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

  it('works with the circuit as it asks: a circuit to build has one that does, offered instead off a desktop', async () => {
    for (const station of stations) {
      const { check } = station;
      if (check.type === 'build') {
        expect(await checkBuild(check, check.example), station.id).toEqual({ kind: 'right' });
        expect(station.devices, station.id).toEqual(['desktop']);
        expect(station.instead, station.id).toBeTruthy();
      }
      if (check.type === 'component') expect(rightComponent(check), station.id).not.toBeNull();
      if (check.type === 'order') {
        expect([...check.start].sort(), station.id).toEqual(check.steps.map((s) => s.id).sort());
        expect(checkOrder(check, check.start).kind, station.id).not.toBe('right');
      }
      if (check.type === 'sketch') {
        const ys = await curveAt(check.plot.latex, check.xs);
        for (const y of ys ?? [NaN]) expect(y >= check.plot.y.min && y <= check.plot.y.max, `${station.id} ${y}`).toBe(true);
      }
      if (station.slider) {
        const { min, max, start } = station.slider;
        expect(start >= min && start <= max, station.id).toBe(true);
      }
      if (station.plot) {
        const [y] = (await curveAt(station.plot.latex, [(station.plot.x.min + station.plot.x.max) / 2])) ?? [NaN];
        expect(Number.isFinite(y), station.id).toBe(true);
      }
    }
  });

  it('has every text in English and German', () => {
    const texts: Localized[] = [
      worksheet.title,
      worksheet.intro,
      worksheet.scenario,
      worksheet.figure!.caption,
      ...worksheet.figure!.frames.map((f) => f.label),
      ...worksheet.parts.flatMap((p) => [p.title, ...(p.task ? [p.task] : [])]),
      ...stations.flatMap((s) => [s.title, s.question, s.solution, ...s.hints.map((h) => h.text), ...(s.caption ? [s.caption] : []), ...checkTexts(s)]),
      ...worksheet.cards.flatMap((c) => [c.title, ...c.body]),
    ];
    for (const text of texts) {
      expect(text.en.trim(), JSON.stringify(text)).not.toBe('');
      expect(text.de?.trim(), JSON.stringify(text)).toBeTruthy();
    }
    // LaTeX that kept its backslashes: no `cdot` for `\\cdot`, no form feed for `\\f`, `$` in pairs.
    const prose = texts.flatMap((t) => [t.en, t.de ?? '']);
    const maths = [...worksheet.cards.flatMap((c) => (c.formula ? [c.formula] : [])), ...prose.flatMap((t) => [...t.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]))];
    for (const text of prose) expect(text, text).not.toMatch(/[\u0000-\u0008\u000b-\u001f]/);
    for (const math of maths) expect(math, math).not.toMatch(/(^|[^\\a-zA-Z{])(cdot|frac|mathrm|Omega|qquad|parallel|left|right|sqrt|approx|eta|gg|sym)\b/);
    for (const text of texts.flatMap((t) => [t.en, t.de ?? ''])) expect((text.match(/\$/g) ?? []).length % 2, text).toBe(0);
  });
});

it('lists one worksheet per family, each after the families it builds on', () => {
  const families = WORKSHEETS.map((w) => w.family);
  expect(new Set(families).size).toBe(families.length);
  for (const [k, family] of families.entries())
    for (const before of ELECTRICAL.buildsOn[family] ?? []) if (families.includes(before)) expect(families.indexOf(before), `${before} before ${family}`).toBeLessThan(k);
});

it('lists the Einführung in its order, T1 first, with ids of its own', () => {
  expect(INTRODUCTION.map((w) => w.family)).toEqual(INTRODUCTION.map((_, k) => `T${k + 1}`));
  expect(new Set(LESSONS.map((w) => w.id)).size).toBe(LESSONS.length);
});

describe.each(LESSONS.map((g) => [g.id, g] as const))('%s, drawn', (_, generator) => {
  it('draws the same task from the same seed', () => {
    for (const { id } of generator.given)
      for (const seed of SEEDS) expect(JSON.stringify(makeSheet(generator, seed, id)), seed).toBe(JSON.stringify(makeSheet(generator, seed, id)));
  });

  it('names every variant of what is given in English and German, each once', () => {
    expect(generator.given.length).toBeGreaterThan(0);
    expect(new Set(generator.given.map((v) => v.id)).size).toBe(generator.given.length);
    for (const { label } of generator.given) expect(label.de?.trim() && label.en.trim()).toBeTruthy();
    // A select shows plain text: no LaTeX in a variant's name.
    for (const { label } of generator.given) expect(label.en + label.de).not.toContain('$');
  });
});

it('says in one line, in English and German, what each lesson teaches', () => {
  for (const lesson of LESSONS) {
    expect(lesson.summary.en.trim(), lesson.id).not.toBe('');
    expect(lesson.summary.de?.trim(), lesson.id).toBeTruthy();
    expect(lesson.summary.en.length, lesson.id).toBeLessThanOrEqual(100);
  }
});
