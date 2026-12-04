import { beforeAll, describe, expect, it } from 'vitest';
import { checkEquation, checkStation, rightAnswer } from '@app/check';
import { loadEngineForTests } from '@app/test/engine';
import { familyTests } from '@app/test/family-tests';
import { makeSheet } from '@app/worksheet/sheet';
import type { Check, Worksheet } from '@sdk/model';
import { REARRANGING } from './generator';
import SCENARIOS from './scenarios';

beforeAll(loadEngineForTests);

const SEEDS = Array.from({ length: 24 }, (_, k) => `m2-${k}`);
const NONE = { elements: [], solution: null };

const stationOf = (worksheet: Worksheet, id: string) => worksheet.parts.flatMap((p) => p.stations).find((s) => s.id === id)!;

describe('M2 Rearranging formulas', () => {
  it('never asks for the quantity the formula has alone already', () => {
    for (const scenario of SCENARIOS) for (const ask of scenario.asks) expect(ask.key, scenario.id).not.toBe(scenario.alone);
  });

  it('takes the formula rearranged for the quantity asked, not the formula as given or another form', async () => {
    for (const seed of SEEDS) {
      const worksheet = makeSheet(REARRANGING, seed, 'any');
      const station = stationOf(worksheet, 'rearrange');
      const wanted = station.check as Check<'equation'>;
      const scenario = SCENARIOS.find((s) => worksheet.scenario.en!.includes(`$${s.formula}$`))!;
      const solved = (await rightAnswer(wanted, NONE, 'en')) as string;
      expect(solved, seed).toMatch(new RegExp(`^${wanted.solvedFor!.replace('\\', '\\\\')} = `));
      expect(await checkEquation(wanted, solved!, NONE), `${seed} ${solved}`).toMatchObject({ kind: 'right' });
      // The same equation with the quantity asked not alone is not yet rearranged.
      expect(await checkEquation(wanted, scenario.formula, NONE), `${seed} ${scenario.formula}`).toMatchObject({ kind: 'notSolvedFor' });
      const [left, right] = solved!.split(' = ');
      expect(await checkEquation(wanted, `${left} = \\frac{1}{${right}}`, NONE), `${seed} upside down`).not.toMatchObject({ kind: 'right' });
    }
  });

  it('takes the value asked, worked out from the two given, in another unit too', async () => {
    for (const seed of SEEDS) {
      const station = stationOf(makeSheet(REARRANGING, seed, 'any'), 'insert');
      const answer = await rightAnswer(station.check, NONE, 'en');
      expect(answer, seed).toBeTruthy();
      expect(await checkStation(station.check, answer!, NONE), `${seed} ${answer}`).toMatchObject({ kind: 'right' });
    }
  });
});

familyTests(REARRANGING);
