/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSheet } from '../worksheet/sheet';
import { LANGUAGES, text } from '@sdk/text';
import { languagesOf, type Subject } from '@sdk/subject';
import type { Lesson } from '@sdk/model';
import { plainValue } from '../kinds/core/numbers';
import { beforeAll, describe, expect, it } from 'vitest';
import { Random } from '@sdk/random';
import { api, type CircuitValue, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { checkOrder, rightComponent, withRightModels } from '../worksheet/answers';
import { balancesOf, checkBuild, checkDrawing, checkGiven, checkStation, curveAt, expectedOf, rightAnswer, tendencies, type Context } from '../check';
import { workedOut } from '../worksheet/worked';
import type { Expected } from '../kinds/core/numbers';
import { filledDrawing, VALUES, type DrawnCircuit } from '../worksheet/draw';
import { renameParts } from '../worksheet/rename';
import { judgeAsked, plainName } from '../worksheet/lines';
import { figureNames } from '../worksheet/names';
import { circuitOf } from '@sdk/model';
import { namesOf, type Station, type ValueCheck, type Worksheet, type WorksheetFrame, type WorksheetGenerator } from '../worksheet/model';
import { layOut, optional, slotsOf, viewOf } from '../worksheet/state';
import { fingerprint } from '../worksheet/fingerprint';
import { lessonsOf } from '../subjects';
import { SHARED_INTRODUCTION } from '../einfuehrung';
import { loadEngineForTests } from './engine';
import { expectLanguages, textsIn } from './languages';
import { CONTENT, YAML_SUBJECTS } from './yaml-packs';

/** What the generator tests of a family share; for the tests only. */

/** The worksheet a seed draws in a variant, with its circuit as solved once every model is right. */
export async function drawnAndSolved(generator: WorksheetGenerator, seed: string, given: string) {
  const worksheet = makeSheet(generator, seed, given);
  const elements = withRightModels(worksheet);
  const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
  expect(solution.error, seed).toBeFalsy();
  return { worksheet, elements, solution };
}

/**
 * Every value the text gives (the A5 station `given`) is the value of the quantity it stands for,
 * as the engine solves the circuit: the text and the figure tell the same task.
 */
export async function expectGivenValuesOfCircuit(
  worksheet: Worksheet,
  elements: EditorElement[],
  solution: Kirchhoff,
  quantityOf: (symbol: string, solution: Kirchhoff, elements: EditorElement[]) => Promise<CircuitValue | null> | CircuitValue | null,
) {
  const station = worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === 'given');
  if (station?.check.type !== 'assign') throw new Error('No A5 station "given".');
  for (const item of station.check.items) {
    const value = await quantityOf(item.answers[0], solution, elements);
    const text = plainValue(item.value);
    expect(value?.result, `${text} as ${item.answers[0]}`).toBeTruthy();
    const ratio = await api.evaluate(`\\frac{${text}}{${value!.result}}`);
    expect(Number(ratio.value), `${text} as ${item.answers[0]}`).toBeCloseTo(1, 9);
  }
}

/** The fields that give a part a value to draw, as the A27 editor offers them. */
const DRAWN_FIELDS = ['r', 'u', 'i', 'internalResistance', 'internalConductance', 'ratedU', 'ratedP'] as const;

/** The values the text writes: each side of every `$…$` that evaluates to a number with a unit. */
async function statedValues(text: string): Promise<string[]> {
  const sides = [...text.matchAll(/\$([^$]+)\$/g)].flatMap((m) => m[1].split(/=|\\approx/)).map((s) => s.trim());
  const values: string[] = [];
  for (const side of new Set(sides)) {
    const result = await api.evaluate(side).catch(() => null);
    if (result && Number.isFinite(Number(result.value))) values.push(side);
  }
  return values;
}

/**
 * A27 draws only what the text gives: every value of a part that is not open is one the scenario
 * or a task states (a rating plate as both of its values). Any other part is open, drawn blank.
 */
export async function expectDrawnValuesStated(worksheet: Worksheet) {
  if (!circuitOf(worksheet)) return;
  const stated = await statedValues([worksheet.scenario, ...worksheet.parts.flatMap((part) => (part.task ? [part.task] : []))].map((t) => text(t, 'en')).join(' '));
  for (const part of withRightModels(worksheet)) {
    if (worksheet.figure!.open?.includes(part.id)) continue;
    for (const field of DRAWN_FIELDS) {
      const value = part[field]?.trim();
      if (!value) continue;
      let found = false;
      for (const side of stated) {
        const ratio = await api.evaluate(`\\frac{${side}}{${value}}`).catch(() => null);
        if (ratio && Math.abs(Number(ratio.value) - 1) < 1e-9) {
          found = true;
          break;
        }
      }
      expect(found, `${part.id}.${field} = ${value} is not in the text: draw it open`).toBe(true);
    }
  }
}

/** The phone check: every station is offered on a phone, none replaced or skipped. */
export function expectAllOnPhone(worksheet: Worksheet) {
  expect(slotsOf(layOut(worksheet, 'phone')).every((slot) => slot.station !== null)).toBe(true);
}

/** The magnitude of a value, in its unit without prefix. */
export async function magnitude(value: CircuitValue | null, unit: string): Promise<number> {
  const plain = await api.evaluate(`\\frac{${value!.result}}{1\\,\\mathrm{${unit}}}`);
  return Math.abs(Number(plain.value));
}

/**
 * `circuit` and its frames as a learner might draw them: moved elsewhere on the grid, the parts
 * renamed by `rename`, the frames labelled in German.
 */
export function drawnCopy(circuit: EditorElement[], frames: WorksheetFrame[], rename: (id: string) => string): DrawnCircuit {
  const moved = (e: EditorElement): EditorElement => ({
    ...e,
    id: e.kind === 'wire' ? e.id : rename(e.id),
    x: e.x + 200,
    y: e.y + 100,
    ...(e.x2 !== undefined ? { x2: e.x2 + 200, y2: e.y2! + 100 } : {}),
    ...(e.bends ? { bends: e.bends.map((p) => ({ x: p.x + 200, y: p.y + 100 })) } : {}),
  });
  const ids = new Map(circuit.map((e) => [e.id, e.kind === 'wire' ? e.id : rename(e.id)]));
  return {
    elements: circuit.map(moved),
    frames: frames.map((f) => ({ id: f.id, label: text(f.label, 'de'), members: f.members.map((id) => ids.get(id) ?? id), terminals: [] })),
  };
}

/**
 * The higher levels hold for the worksheet: the Gegeben lines as the text gives them, the names
 * of what is asked, and the circuit drawn elsewhere under other names all check as right.
 */
export async function expectLevelsRight(worksheet: Worksheet) {
  const stations = slotsOf(layOut(worksheet, 'desktop', viewOf(3))).flatMap((slot) => (slot.station ? [slot.station] : []));
  for (const { check } of stations) {
    if (check.type === 'given') {
      const lines = check.items.map((item) => `${item.names[0]} = ${plainValue(item.value)}`);
      expect(await checkGiven(check.items, lines), lines.join('; ')).toMatchObject({ kind: 'right' });
    } else if (check.type === 'asked') {
      expect(judgeAsked(check.quantities, check.quantities.map((q) => `${namesOf(q)[0]} = ?`))).toMatchObject({ kind: 'right' });
    } else if (check.type === 'draw') {
      const drawn = drawnCopy(check.circuit, check.frames, (id) => `${id}x`);
      const verdict = await checkDrawing(check, drawn);
      expect(verdict, JSON.stringify(verdict)).toMatchObject({ kind: 'right' });
      if (verdict.kind !== 'right') continue;
      // The sheet goes on in the drawing: an equivalent source between A and B is the same there.
      const renamed = renameParts(worksheet, verdict.parts!, verdict.points);
      const before = [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further];
      const after = [...renamed.parts.flatMap((p) => p.stations), ...renamed.further];
      for (const [k, station] of before.entries()) {
        if (station.check.type !== 'value' || station.check.source === undefined) continue;
        const was = await expectedOf(station.check, { elements: check.circuit, solution: null });
        const is = await expectedOf(after[k].check as ValueCheck, { elements: drawn.elements, solution: null });
        expect(is?.value, station.id).toBe(was?.value);
      }
      // A part the text gives no value for may be drawn without one; the figure then takes the sheet's.
      if (check.open?.length) {
        const blank = { ...drawn, elements: drawn.elements.map((e) => (check.open!.includes(e.id.slice(0, -1)) ? { ...e, ...Object.fromEntries(VALUES.map((key) => [key, undefined])) } : e)) };
        const open = await checkDrawing(check, blank);
        expect(open, JSON.stringify(open)).toMatchObject({ kind: 'right' });
        if (open.kind !== 'right') continue;
        expect(filledDrawing(blank.elements, check, open.parts!)).toEqual(drawn.elements);
      }
    }
  }
}

/** Every station, with what replaces it on smaller devices. */
const stationsOf = (stations: Station[]): Station[] => stations.flatMap((s) => [s, ...(s.instead ? stationsOf([s.instead]) : [])]);

/**
 * What every worksheet must hold, as tests of the `describe` it is called in: its stations, their
 * checks and hints, its figure and texts, solved by the engine and checked on the higher levels.
 * `familyTests` runs it on every sheet a lesson draws; the Einführung and the exams call it alone.
 */
export function sheetChecks(worksheet: Worksheet) {
  const figure = circuitOf(worksheet);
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
  // A logic or number task (the digital pack) names its variables in the task itself.
  const logicTask = stations.some((s) => LOGIC_TYPES.includes(s.check.type));
  it.skipIf(worksheet.family.startsWith('T') || logicTask)('asks what is given and what is asked', () => {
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
    for (const text of textsIn(stations)) for (const value of Object.values(text)) for (const [, key] of value.matchAll(/\\sym\{(\w+)\}/g)) expect(names, value).toHaveProperty(key);
  });

  it.skipIf(!figure)('draws only values the text gives: every other part is open', async () => {
    await expectDrawnValuesStated(worksheet);
  });

  it('checks as right on the higher levels: Gegeben and Gesucht typed, the circuit drawn', async () => {
    await expectLevelsRight(worksheet);
  });

  // A sheet of the format 2 links topics of the Formelsammlung, each checked by the pack build.
  it.skipIf(!!worksheet.topics)('links only info cards it has', () => {
    const linked = [...stations.flatMap((s) => [...(s.cards ?? []), ...s.hints.flatMap((h) => (h.card ? [h.card] : []))]), ...Object.values(figure?.frameCards ?? {})];
    for (const id of linked) expect(cards, id).toContain(id);
    for (const frame of Object.keys(figure?.frameCards ?? {})) expect(figure!.frames.map((f) => f.id)).toContain(frame);
  });

  it.skipIf(!figure)('asks only for parts of its circuit', () => {
    // A part may also come with a model chosen into the figure (A1).
    const models = stations.flatMap((s) => (s.check.type === 'model' ? s.check.options.flatMap((o) => o.elements) : []));
    const parts = [...figure!.circuit, ...models].map((e) => e.id);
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
      const frame = figure?.frames.find((f) => f.id === (station.check as { frame: string }).frame);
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

  it.skipIf(!figure)('solves, and every value and tendency asked for comes out of the solution', async () => {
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

  it.skipIf(!!figure)('can be done on every level with the solve tools: each right answer, in each language, checks as right', async () => {
    const context: Context = { elements: [], solution: null };
    for (const level of [1, 2, 3, 4] as const)
      for (const { station } of slotsOf(layOut(worksheet, 'desktop', viewOf(level)))) {
        if (!station || optional(station)) continue;
        for (const language of LANGUAGES) {
          const answer = await rightAnswer(station.check, context, language);
          expect(answer, `level ${level} ${station.id}`).not.toBeNull();
          expect(await checkStation(station.check, answer!, context), `level ${level} ${station.id} ${language}: ${JSON.stringify(answer)}`).toMatchObject({ kind: 'right' });
        }
      }
  });

  it.skipIf(!!figure)('works out every value asked without a figure, from the values the task writes', async () => {
    const context: Context = { elements: [], solution: null };
    for (const station of stations) {
      if (station.check.type !== 'value') continue;
      const value = await expectedOf(station.check, context);
      expect(Number.isFinite(Number(value?.value)), station.id).toBe(true);
    }
  });

  it('works with the circuit as it asks: a circuit to build has one that does, offered instead on a phone', async () => {
    for (const station of stations) {
      const { check } = station;
      if (check.type === 'build') {
        expect(await checkBuild(check, check.example), station.id).toEqual({ kind: 'right' });
        expect(station.devices, station.id).toEqual(['desktop', 'tablet']);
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

  it('gives a working to every station worked out by a formula', () => {
    // A value, a table, a balance and an equation the engine checks against an expected formula.
    const missing = stations.filter((s) => {
      const type = s.check?.type;
      return (type === 'value' || type === 'table' || type === 'balance' || (type === 'equation' && !s.check.rules)) && !s.working?.length;
    });
    expect(missing.map((s) => s.id)).toEqual([]);
  });

  const worked = stations.filter((s) => s.working?.length);
  it.skipIf(!worked.length)('works out every working to what its station asks, naming every quantity in it', async () => {
    const elements = figure ? withRightModels(worksheet) : [];
    const solution = figure ? await api.solveKirchhoff(toKirchhoffRequest(elements)) : null;
    const context: Context = { elements, solution };
    const names = figureNames(worksheet);
    /** Whether `a` and `b` are the same value, within `tolerance`. */
    // As a value is checked: by its size, unless its sign counts.
    const same = async (a: Expected | null | undefined, b: Expected | undefined, tolerance = 0.01, signed = false) => {
      if (!a?.result || !b?.result) return false;
      const ratio = await api.evaluate(`\\frac{${a.result}}{${b.result}}`).catch(() => null);
      // A share in percent is a plain number too: 90 % over 0.9 is 100 %.
      const r = Number(ratio?.value) / (ratio?.unit === '%' ? 100 : 1);
      return ratio?.dimension === 'one' && Math.abs((signed ? r : Math.abs(r)) - 1) <= tolerance;
    };
    for (const station of worked) {
      const working = station.working!;
      const named = { ...Object.assign({}, ...working.map((step) => step.names ?? {})), ...names };
      for (const step of working)
        for (const [, key] of `${step.quantity ? `\\sym{${step.quantity}}` : ''}${step.formula ?? step.line}`.matchAll(/\\sym\{(\w+)\}/g))
          expect(named[key], `${station.id}: \\sym{${key}} has no name`).toBeTruthy();
      for (const language of LANGUAGES) {
        const lines = await workedOut(working, names, language);
        for (const line of lines) expect(line.error, `${station.id} ${language}`).toBeUndefined();
      }
      const lines = await workedOut(working, names, 'en');
      const results = lines.flatMap((line) => (line.result ? [line.result] : []));
      const { check } = station;
      if (check.type === 'value') {
        const value = await expectedOf(check, context);
        expect(await same(value, results.at(-1), check.tolerance ?? 0.01, check.signed), `${station.id}: the working ends at ${results.at(-1)?.result}, not ${value?.result}`).toBe(true);
      } else if (check.type === 'table' || check.type === 'balance') {
        const asked =
          check.type === 'table'
            ? check.rows.flatMap((row) => check.quantities.map((quantity) => ({ part: row.part, quantity })))
            : Object.values((await balancesOf(context))?.[0] ?? {}).map((expected) => ({ expected }));
        expect(asked.length, station.id).toBeGreaterThan(0);
        for (const cell of asked) {
          const value = await expectedOf(cell as ValueCheck, context);
          let found = false;
          for (const result of results) if (await same(value, result)) found = true;
          expect(found, `${station.id}: the working has no line for ${JSON.stringify(cell)}`).toBe(true);
        }
      } else if (check.type === 'equation' && !check.rules) {
        const last = lines.at(-1)!.steps.at(-1)!.latex;
        expect(await checkStation(check, last, context), `${station.id}: ${last}`).toMatchObject({ kind: 'right' });
      }
    }
  });

  it('writes LaTeX with its backslashes in every text', () => {
    // Every text is in the lesson's languages: src/test/languages.test.ts.
    const prose = textsIn(worksheet).flatMap((t) => Object.values(t));
    // LaTeX that kept its backslashes: no `cdot` for `\\cdot`, no form feed for `\\f`, `$` in pairs.
    const maths = [...worksheet.cards.flatMap((c) => [...(c.formula ? [c.formula] : []), ...(c.symbols ?? []).flatMap((row) => [row.symbol, ...(row.unit ? [row.unit] : [])])]), ...prose.flatMap((t) => [...t.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]))];
    for (const text of prose) expect(text, text).not.toMatch(/[\u0000-\u0008\u000b-\u001f]/);
    for (const math of maths) expect(math, math).not.toMatch(/(^|[^\\a-zA-Z{])(cdot|frac|mathrm|Omega|qquad|parallel|left|right|sqrt|approx|eta|gg|sym)\b/);
    for (const text of prose) expect((text.match(/\$/g) ?? []).length % 2, text).toBe(0);
  });
}

/** The check types of the logic and number kinds (src/kinds/logic/). */
const LOGIC_TYPES: string[] = ['truthTable', 'number', 'kvFill', 'kvBlocks', 'expression', 'terms', 'qmcTable', 'gates', 'bitRow'];

/** The seeds the fingerprints are recorded for (src/test/fingerprints.test.ts). */
export const SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];

/** The packs of content/: TypeScript ones and those of the format 2 (./yaml-packs.ts). */
const SUBJECTS = [...Object.values(import.meta.glob<Subject>('../../content/*/subject.ts', { eager: true, import: 'default' })), ...YAML_SUBJECTS];

/** What a family's tests may add to `familyTests`. */
export interface FamilyExtra {
  /** The seeds of the sweep, in every variant of what is given; the recorded ones by default. */
  seeds?: string[];
  /**
   * The value in the solved circuit of a quantity Gegeben (A5) lists, by its key: every value the
   * text gives must be it, so the text and the figure tell the same task.
   */
  givenValue?: (key: string, solution: Kirchhoff, elements: EditorElement[]) => Promise<CircuitValue | null> | CircuitValue | null;
}

/**
 * The tests every lesson of a pack gets from one call in its generator.test.ts: the sweep over
 * seeds and variants (`sheetChecks`, solved by the engine, on every level), the same task from the
 * same seed, Gegeben as the text gives it, every station on a phone, its texts in its languages,
 * its tasks as recorded in its pack's fingerprints, and every scenario drawn from some seed.
 */
export function familyTests(generator: WorksheetGenerator, extra: FamilyExtra = {}) {
  const seeds = extra.seeds ?? SEEDS;
  // A lesson of the app's shared Einführung is in both languages, its fingerprints the app's.
  const shared = SHARED_INTRODUCTION.includes(generator);
  const subject = SUBJECTS.find((s) => lessonsOf(s).includes(generator));
  const languages = shared ? LANGUAGES : subject && languagesOf(subject, generator);
  // A lesson a YAML one of its id replaces (the port, 21.9) no longer sets its pack's tasks.
  const replaced = !shared && !!subject && existsSync(join(CONTENT, subject.id, 'lessons', `${generator.id}.yaml`));
  const prints = shared ? join(dirname(fileURLToPath(import.meta.url)), '../einfuehrung/fingerprints.json') : subject && !replaced ? join(CONTENT, subject.id, 'fingerprints.json') : undefined;
  const scenarios = (generator as Partial<Lesson<{ id: string }>>).scenarios ?? [];

  describe(`${generator.family} ${generator.id}`, () => {
    beforeAll(loadEngineForTests);

    it('names every variant of what is given once, in plain text, and says in one line what it teaches', () => {
      expect(generator.given.length).toBeGreaterThan(0);
      expect(new Set(generator.given.map((v) => v.id)).size).toBe(generator.given.length);
      // A select shows plain text: no LaTeX in a variant's name.
      for (const { label } of generator.given) expect(Object.values(label).join(' ')).not.toContain('$');
      for (const summary of Object.values(generator.summary)) expect(summary.length).toBeLessThanOrEqual(100);
    });

    it.skipIf(!scenarios.length)('draws every scenario from some seed', () => {
      // With a variant chosen, the scenario is the first draw of the seed's stream.
      const seen = new Set(Array.from({ length: 20 * scenarios.length }, (_, k) => new Random(`scenario-${k}`).pick(scenarios).id));
      expect([...seen].sort()).toEqual(scenarios.map((s) => s.id).sort());
    });

    describe.each(generator.given.map((v) => [v.id] as const))('given %s', (given) => {
      it('draws the same task from the same seed', () => {
        for (const seed of seeds) expect(JSON.stringify(makeSheet(generator, seed, given)), seed).toBe(JSON.stringify(makeSheet(generator, seed, given)));
      });

      it('loses no station on a phone', () => {
        for (const seed of seeds) expectAllOnPhone(makeSheet(generator, seed, given));
      });

      it.skipIf(!languages)('writes every text in its languages', () => {
        expectLanguages({ title: generator.title, summary: generator.summary, given: generator.given }, languages!, generator.id);
        for (const seed of seeds) expectLanguages(makeSheet(generator, seed, given), languages!, `${generator.id}?seed=${seed}&given=${given}`);
      });

      it.skipIf(!prints)('sets the tasks recorded in its pack\'s fingerprints', () => {
        const recorded = existsSync(prints!) ? (JSON.parse(readFileSync(prints!, 'utf8')) as Record<string, string>) : {};
        for (const seed of SEEDS) {
          const key = `lesson/${generator.id}?seed=${seed}&given=${given}`;
          expect(fingerprint(makeSheet(generator, seed, given)), `${key} changed; accept with \`npm run fingerprints\` if that was meant`).toBe(recorded[key]);
        }
      });

      it.skipIf(!extra.givenValue)('gives in the text the values of the circuit it solves', async () => {
        for (const seed of seeds) {
          const { worksheet, elements, solution } = await drawnAndSolved(generator, seed, given);
          await expectGivenValuesOfCircuit(worksheet, elements, solution, extra.givenValue!);
        }
      });

      describe.each(seeds.map((seed) => [seed, makeSheet(generator, seed, given)] as const))('?seed=%s', (_, worksheet) => sheetChecks(worksheet));
    });
  });
}
