import { makeSheet } from './worksheet/sheet';
import { text, type Localized } from '@sdk/text';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadProgress, saveProgress, EMPTY_PROGRESS } from './progress';
import { resetSheets, solvedState, wrongState } from './testing';
import { drawStation, type DrawnCircuit } from './worksheet/draw';
import { withRightModels } from './worksheet/answers';
import { FRESH } from './worksheet/state';
import { LINE } from '../content/electrical/line/generator';
import { checkStation, rightAnswer, type Context } from './check';
import { loadEngineForTests } from './test/engine';
import { EMPTY_DRAWING } from './worksheet/drawing';
import { layOut, slotsOf, viewOf } from './worksheet/state';
import { WORKSHEETS } from '../content/electrical/subject';
import { drawnAndSolved } from './test/family-tests';

const local = (localized: Localized) => text(localized, 'en');

describe('test tools', () => {
  it('solves A27 with the sheet\'s own circuit and frames, its parts paired with themselves', () => {
    const worksheet = makeSheet(LINE, 't', 'cable');
    const state = solvedState(drawStation(worksheet), worksheet, FRESH, local);
    expect(state.solved).toBe(true);
    expect(state.verdict).toEqual({ kind: 'right', names: {}, parts: {}, points: {} });
    const drawn = state.answer as DrawnCircuit;
    expect(drawn.elements).toEqual(withRightModels(worksheet));
    expect(drawn.frames.map((f) => f.label)).toEqual(worksheet.figure!.frames.map((f) => text(f.label, 'en')));
  });

  it('enters a wrong value as a try, and leaves the station open', () => {
    expect(wrongState(FRESH, '1.2\\cdot 5\\,\\Omega')).toMatchObject({ tries: 1, solved: false, answer: '1.2\\cdot 5\\,\\Omega', verdict: { kind: 'wrong' } });
  });

  it('forgets only the worksheets reset', () => {
    saveProgress({ ...EMPTY_PROGRESS, sheets: { a: {}, b: {} } as never });
    resetSheets(['a']);
    expect(Object.keys(loadProgress().sheets)).toEqual(['b']);
  });
});

describe('the right answers the test tools enter', () => {
  beforeAll(loadEngineForTests);

  it('check as right wherever there is one answer to give, on every level of every sheet', async () => {
    const skipped = new Set<string>();
    for (const generator of WORKSHEETS) {
      for (const variant of generator.given) {
        const { worksheet, elements, solution } = await drawnAndSolved(generator, 'right', variant.id);
        for (const level of [1, 3] as const) {
          const stations = slotsOf(layOut(worksheet, 'desktop', viewOf(level))).flatMap((slot) => (slot.station ? [slot.station] : []));
          const others = stations.flatMap((s) => (s.check.type === 'value' ? [{ title: s.title, check: s.check }] : []));
          const context: Context = { elements, solution, others, drawing: EMPTY_DRAWING, aliases: {}, carried: null };
          for (const station of stations) {
            const answer = await rightAnswer(station.check, context, 'en');
            const where = `${generator.id} ${variant.id} level ${level} ${station.id}`;
            if (answer === null) {
              skipped.add(station.check.type);
              continue;
            }
            const verdict = await checkStation(station.check, answer, context);
            // A step that waits for marks on the figure has no answer to check without them.
            if (verdict.kind === 'waiting') continue;
            expect(verdict, `${where}: ${JSON.stringify(answer)}`).toMatchObject({ kind: 'right' });
          }
        }
      }
    }
    // Only what is answered on the figure (or drawn, or chosen freely) has no answer entered.
    expect([...skipped].sort()).toEqual(['arrows', 'draw', 'equation', 'junctions', 'loops', 'own', 'reduce', 'signs']);
  }, 120_000);
});
