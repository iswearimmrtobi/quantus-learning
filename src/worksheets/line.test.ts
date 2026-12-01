import { beforeAll, describe, expect, it } from 'vitest';
import { api } from '@quantus/api';
import { expectedOf, solveChanged, valueOf } from '../check';
import { Random } from '../generate/random';
import { loadEngineForTests } from '../test/engine';
import { rightComponent } from '../worksheet/answers';
import type { Station } from '../worksheet/model';
import { checkDrawing } from '../check';
import { drawStation, filledDrawing } from '../worksheet/draw';
import { HALF, toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { drawnAndSolved, drawnCopy, expectAllOnPhone, magnitude } from './family-tests';
import { CORES, drawLine, GIVEN, LINE, LOAD, SCENARIOS, SOURCE } from './line';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 12 }, (_, k) => `b3-${k}`);

const stationOf = (stations: Station[], id: string) => stations.find((s) => s.id === id);

describe.each(GIVEN.map((v) => [v.id] as const))('B3 given %s', (given) => {
  it('gives each core the resistance of its metal, length, cross-section and temperature, or the one measured', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { solution } = await drawnAndSolved(LINE, seed, given);
      for (const core of CORES) expect((await magnitude(valueOf(solution, core, 'resistance'), 'Ω')) / d.core, `${seed} ${core}`).toBeCloseTo(1, given === 'measured' ? 9 : 6);
      // The cable takes 1 % to 15 % of the supply.
      const drop = 1 - (await magnitude(valueOf(solution, LOAD, 'voltage'), 'V')) / (await magnitude(valueOf(solution, SOURCE, 'voltage'), 'V'));
      expect(drop, seed).toBeGreaterThan(0.01);
      expect(drop, seed).toBeLessThan(0.15);
    }
  });

  it('chooses the thinnest cable that keeps the drop within 3 %', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { worksheet, elements } = await drawnAndSolved(LINE, seed, given);
      const rating = stationOf(worksheet.parts.flatMap((p) => p.stations), 'rating')!;
      if (rating.check.type !== 'component') throw new Error('No A21 station.');
      const right = rightComponent(rating.check)!;
      const smaller = rating.check.options.filter((o) => o.value < right.value).at(-1);
      // The cores of another cross-section: a measured resistance scaled to it.
      const dropWith = async (area: number) => {
        const set = given === 'measured' ? { rOverride: `${d.core}\\cdot\\frac{${d.area}}{${area}}\\,\\Omega` } : { area: `${area}mm^2` };
        const after = await solveChanged(elements, CORES.map((id) => ({ part: id, set })));
        return 1 - (await magnitude(valueOf(after, LOAD, 'voltage'), 'V')) / d.u;
      };
      expect(await dropWith(right.value), seed).toBeLessThanOrEqual(0.03 + 1e-9);
      if (smaller) expect(await dropWith(smaller.value), seed).toBeGreaterThan(0.03);
    }
  });

  it('asks on the slider for the length that leaves the load 97 %, or for the length measured', async () => {
    for (const seed of SEEDS) {
      const random = new Random(seed);
      const d = drawLine(random, random.pick(SCENARIOS), given);
      const { worksheet, elements, solution } = await drawnAndSolved(LINE, seed, given);
      const stations = worksheet.parts.flatMap((p) => p.stations);
      if (given === 'measured') {
        const length = stationOf(stations, 'length')!;
        if (length.check.type !== 'value') throw new Error('No length station.');
        const value = await expectedOf(length.check, { elements, solution });
        expect(Number((await api.evaluate(`\\frac{${value!.result}}{1\\,\\mathrm{m}}`)).value) / d.length, seed).toBeCloseTo(1, 1);
        continue;
      }
      const explore = stationOf(stations, 'explore')!;
      if (explore.check.type !== 'value' || !explore.check.expected || !explore.slider) throw new Error('No A19 station.');
      const metres = Number((await api.evaluate(`\\frac{${explore.check.expected}}{1\\,\\mathrm{m}}`)).value);
      expect(metres, seed).toBeLessThan(explore.slider.max);
      const after = await solveChanged(elements, CORES.map((id) => ({ part: id, set: { length: `${metres}m` } })));
      expect((await magnitude(valueOf(after, LOAD, 'voltage'), 'V')) / d.u, seed).toBeCloseTo(0.97, 6);
    }
  });

  it('loses no station on a phone', () => expectAllOnPhone(LINE.make(new Random('phone'), given)));
});

/** A core drawn as a resistor in its middle, with leads to where it began and ended; its value as given. */
function asResistor(core: EditorElement, id: string, r: string | undefined): EditorElement[] {
  const [x0, x1] = [Math.min(core.x, core.x2!), Math.max(core.x, core.x2!)];
  const mid = (x0 + x1) / 2;
  return [
    { id: `${id}a`, kind: 'wire', x: x0, y: core.y, x2: mid - HALF, y2: core.y, rotation: 0 },
    { id, kind: 'resistor', x: mid, y: core.y, rotation: 0, ...(r ? { r } : {}) },
    { id: `${id}b`, kind: 'wire', x: mid + HALF, y: core.y, x2: x1, y2: core.y, rotation: 0 },
  ];
}

it('A27: a core of material, length and cross-section is drawn as a resistor, with a rounded value or none, and framed', async () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const random = new Random(seed);
    const d = drawLine(random, random.pick(SCENARIOS), 'cable');
    const { worksheet } = await drawnAndSolved(LINE, seed, 'cable');
    const { check } = drawStation(worksheet);
    if (check.type !== 'draw') throw new Error('No A27 check.');
    const copy = drawnCopy(check.circuit, check.frames, (id) => `${id}x`);
    for (const value of [undefined, `${d.core.toPrecision(2)}\\Omega`]) {
      const names = { [CORES[0]]: 'R1', [CORES[1]]: 'R2' } as Record<string, string>;
      const elements = copy.elements.flatMap((e) => (names[e.id] ? asResistor(e, names[e.id], value) : [e]));
      const frames = copy.frames.map((f) => ({ ...f, members: f.members.map((id) => names[id] ?? id) }));
      const verdict = await checkDrawing(check, { elements, frames });
      expect(verdict, `${seed} ${value} ${JSON.stringify(verdict)}`).toMatchObject({ kind: 'right' });
      if (verdict.kind !== 'right') continue;
      expect(verdict.parts![CORES[0]]).toBe('R1');
      // The figure has the sheet's cores between the resistors' pins: their resistance is the core's.
      const figure = filledDrawing(elements, check, verdict.parts!);
      const solution = await api.solveKirchhoff(toKirchhoffRequest(figure));
      for (const id of ['R1', 'R2']) {
        expect(figure.find((e) => e.id === id)?.kind).toBe('wire');
        expect((await magnitude(valueOf(solution, id, 'resistance'), 'Ω')) / d.core, `${seed} ${id}`).toBeCloseTo(1, 6);
      }
    }
  }
});

it('draws every scenario from some seed', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => new Random(`s${k}`).pick(SCENARIOS).id));
  expect(seen.size).toBe(SCENARIOS.length);
});
