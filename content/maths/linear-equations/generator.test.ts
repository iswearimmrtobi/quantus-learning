import { describe, expect, it, beforeAll } from 'vitest';
import { checkEquation, checkStation } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { layOut, slotsOf, viewOf } from '@app/worksheet/state';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check, Worksheet } from '@sdk/model';
import { LINEAR_EQUATIONS } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 24 }, (_, k) => `m1-${k}`);
const NONE = { elements: [], solution: null };

const stationOf = (worksheet: Worksheet, id: string) => [...worksheet.parts.flatMap((p) => p.stations), ...worksheet.further].find((s) => s.id === id)!;

describe('M1 Linear equations', () => {
  it('sets up the equation by choice below level 3 and typed from it', () => {
    const worksheet = makeSheet(LINEAR_EQUATIONS, 'm1', 'any');
    for (const level of [1, 2, 3, 4] as const) {
      const ids = slotsOf(layOut(worksheet, 'desktop', viewOf(level))).map((slot) => slot.id);
      // Gesucht comes from level 2.
      expect(ids, `level ${level}`).toEqual(['given', ...(level > 1 ? ['asked'] : []), level < 3 ? 'setup-choice' : 'setup', 'solve', 'probe']);
    }
  });

  it('takes the right equation in numbers or in symbols, the option chosen, and the solution with its unit', async () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(LINEAR_EQUATIONS, seed, 'any');
      const setup = stationOf(worksheet, 'setup').check as Check<'equation'>;
      const choice = stationOf(worksheet, 'setup-choice');
      const right = (choice.check as Check<'choice'>).options.find((o) => o.right)!;
      for (const language of ['en', 'de'] as const) {
        const numbers = right.text[language]!.replace(/\$/g, '');
        expect(await checkEquation(setup, numbers, NONE), `${seed} ${numbers}`).toMatchObject({ kind: 'right' });
      }
      expect(await checkEquation(setup, setup.expected![0], NONE), seed).toMatchObject({ kind: 'right' });
      for (const wrong of (choice.check as Check<'choice'>).options.filter((o) => !o.right))
        expect(await checkEquation(setup, wrong.text.en!.replace(/\$/g, ''), NONE), `${seed} ${wrong.id}`).not.toMatchObject({ kind: 'right' });
      const solve = stationOf(worksheet, 'solve');
      const x = (solve.check as Check<'value'>).expected!;
      expect(await checkStation(solve.check, x, NONE), seed).toMatchObject({ kind: 'right' });
      // The solution makes the equation hold: put in for x, the equation has no unknown left.
      const at = x.replace(/\\,.*$/, '');
      expect(await checkEquation(setup, `x = ${at}`, NONE), `${seed} x = ${at}`).toMatchObject({ kind: 'right' });
      // The right result of the check is the solution.
      const probe = (stationOf(worksheet, 'probe').check as Check<'choice'>).options.find((o) => o.right)!;
      expect(probe.text.en).toBe(`$x = ${at}$`);
    }
  });

  it('keeps x and the values in their scenario’s ranges', () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(LINEAR_EQUATIONS, seed, 'any');
      const x = Number((stationOf(worksheet, 'solve').check as Check<'value'>).expected!.split('\\,')[0]);
      const scenario = SCENARIOS.find((s) => s.question.en === stationOf(worksheet, 'solve').question.en!.split(' Solve')[0])!;
      expect(x, seed).toBeGreaterThanOrEqual(scenario.x.from);
      expect(x, seed).toBeLessThanOrEqual(scenario.x.to);
    }
  });
});

familyTests(LINEAR_EQUATIONS);
