import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { check, rounded, valueOf, type Context } from '../check';
import { carriedChanges } from '../exam/carried';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { withRightModels } from '../worksheet/answers';
import type { ValueCheck, Worksheet } from '../worksheet/model';
import { FRESH, type StationState } from '../worksheet/state';
import { examWaitsFor } from '../worksheet/families';
import { WORKSHEETS } from '../worksheets';
import { CORES } from '../worksheets/line';
import { MOTORHOME } from './motorhome';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 10 }, (_, k) => `motorhome-${k}`);

const solve = async (worksheet: Worksheet) => {
  const elements = withRightModels(worksheet);
  const solution = await api.solveKirchhoff(toKirchhoffRequest(elements));
  expect(solution.error, worksheet.id).toBeFalsy();
  return { elements, solution };
};

const station = (worksheet: Worksheet, id: string) => worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === id)!;
const valueCheck = (worksheet: Worksheet, id: string) => station(worksheet, id).check as ValueCheck;

describe('Wohnmobil', () => {
  it('has the parts a) to e), from the families it names', () => {
    const exam = MOTORHOME.make(new Random('1'));
    expect(exam.parts.map((p) => p.letter)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(exam.parts.map((p) => p.worksheet.family)).toEqual(MOTORHOME.families);
    expect(examWaitsFor(MOTORHOME.families, new Set(), WORKSHEETS)).toEqual(MOTORHOME.families);
  });

  it('asks in each part’s Gesucht only what its task asks', () => {
    for (const seed of SEEDS) {
      const parts = MOTORHOME.make(new Random(seed)).parts;
      const asked = parts.map((p) => {
        const check = station(p.worksheet, 'asked').check;
        return check.type === 'asked' ? check.quantities.map((q) => q.id) : [];
      });
      expect(asked.slice(0, 4), seed).toEqual([['Ri', 'RL'], ['dU', 'UL'], ['I'], ['t']]);
    }
  });

  it('has b) ask the drop across both cores of the cable', async () => {
    for (const seed of SEEDS) {
      const b = MOTORHOME.make(new Random(seed)).parts[1].worksheet;
      const { elements, solution } = await solve(b);
      const context: Context = { elements, solution, others: [], aliases: {}, carried: null };
      const core = valueOf(solution, CORES[0], 'voltage')!;
      const twice = rounded({ ...core, value: String(2 * Math.abs(Number(core.value))) }, 'en')!;
      expect(await check(twice, valueCheck(b, 'drop'), context), seed).toMatchObject({ kind: 'right' });
      expect(await check(rounded(core, 'en')!.replace('-', ''), valueCheck(b, 'drop'), context), seed).not.toMatchObject({ kind: 'right' });
    }
  });

  it('draws the same exam from the same seed', () => {
    expect(MOTORHOME.make(new Random('same'))).toEqual(MOTORHOME.make(new Random('same')));
  });

  it('carries the battery of a) into b) and e), and the fridge and its cable of b) into e), as they are', async () => {
    for (const seed of SEEDS) {
      const [a, b, , , e] = MOTORHOME.make(new Random(seed)).parts.map((p) => p.worksheet);
      const [sa, sb, se] = [await solve(a), await solve(b), await solve(e)];
      const resistance = async (s: typeof sa, part: string) => (await api.evaluate(valueOf(s.solution, part, 'resistance')!.result!)).value;
      expect(await resistance(sb, 'Ri'), seed).toBe(await resistance(sa, 'Ri'));
      expect(await resistance(se, 'R3'), seed).toBe(await resistance(sb, 'RL'));
      expect(await resistance(se, 'R2'), seed).toBe(await resistance(sa, 'Ri'));
      for (const core of CORES) expect(await resistance(se, core), `${seed} ${core}`).toBe(await resistance(sb, core));
      // The cores in e) are framed as in b).
      expect(e.frames.map((f) => f.label.de).sort(), seed).toEqual(expect.arrayContaining(['Hinleiter', 'Rückleiter']));
    }
  });

  it('has e) mark the junctions, loops and arrows before the currents, the fridge’s branch with its cable', async () => {
    for (const seed of SEEDS) {
      const e = MOTORHOME.make(new Random(seed)).parts[4].worksheet;
      const ids = e.parts.flatMap((p) => p.stations).map((s) => s.id);
      expect(ids.slice(0, 5), seed).toEqual(['given', 'asked', 'junctions', 'loops', 'arrows']);
      const { solution } = await solve(e);
      // One current through the cores and the fridge.
      const current = async (part: string) => (await api.evaluate(valueOf(solution, part, 'current')!.result!)).value;
      for (const core of CORES) expect(Math.abs(Number(await current(core))), `${seed} ${core}`).toBeCloseTo(Math.abs(Number(await current('R3'))), 9);
    }
  });

  it('takes a later result worked out from the learner’s own wrong one of a) (Folgefehler)', async () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const exam = MOTORHOME.make(new Random(seed));
      const [a, b, , , e] = exam.parts.map((p) => p.worksheet);
      const { solution } = await solve(a);
      // The learner gets R_i and R_L of a) 20 % too large.
      const wrongly = async (part: string) => `${Number((await api.evaluate(valueOf(solution, part, 'resistance')!.result!)).value) * 1.2}Ohm`;
      const answered = (answer: string): StationState => ({ ...FRESH, answer, verdict: { kind: 'wrong' }, tries: 1 });
      const states = [{ inner: answered(await wrongly('Ri')), 'load-resistance': answered(await wrongly('RL')) }];
      expect(await check(states[0]['load-resistance'].answer as string, valueCheck(a, 'load-resistance'), { elements: withRightModels(a), solution }), seed).toEqual({ kind: 'wrong' });

      for (const [index, sheet, id] of [
        [1, b, 'current'],
        [4, e, 'load-current'],
        [4, e, 'source-current'],
      ] as const) {
        const carried = carriedChanges(exam, index, states);
        expect(carried?.from, seed).toEqual(['a']);
        const right = await solve(sheet);
        const own = (await api.solveKirchhoff(toKirchhoffRequest(withRightModels(sheet).map((el) => ({ ...el, ...carried!.changes.find((c) => c.part === el.id)?.set })))))!;
        const wanted = valueCheck(sheet, id);
        const context: Context = { ...right, carried };
        const ownValue = rounded(valueOf(own, wanted.part!, wanted.quantity!), 'en')!.replace(/\\,\\mathrm\{(.*)\}/, '$1');
        const rightValue = rounded(valueOf(right.solution, wanted.part!, wanted.quantity!), 'en')!.replace(/\\,\\mathrm\{(.*)\}/, '$1');
        expect(await check(rightValue, wanted, context), `${seed} ${id} ${rightValue}`).toEqual({ kind: 'right' });
        expect(await check(ownValue, wanted, context), `${seed} ${id} ${ownValue}`).toEqual({ kind: 'right', carried: ['a'] });
      }
    }
  });

  it('names in b) and e) the part the carried values come from, and gives no value for them', () => {
    for (const seed of SEEDS) {
      const [, b, , , e] = MOTORHOME.make(new Random(seed)).parts;
      expect(b.worksheet.scenario.de, seed).toContain('$R_i$ aus a)');
      expect(e.worksheet.scenario.de, seed).toContain('$R_2$ aus a)');
      expect(e.worksheet.scenario.de, seed).toContain('$R_3$ aus b)');
      for (const part of [b, e]) {
        const given = station(part.worksheet, 'given').check;
        if (given.type !== 'assign') throw new Error('No Gegeben');
        const carried = part.carries!.map((c) => c.element);
        expect(given.items.flatMap((i) => i.answers).filter((id) => carried.includes(id)), seed).toEqual([]);
        expect(part.worksheet.open, seed).toEqual(expect.arrayContaining(carried));
      }
    }
  });
});
