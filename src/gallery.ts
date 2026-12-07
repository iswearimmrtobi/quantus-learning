import { api } from '@quantus/api';
import { toKirchhoffRequest } from '@quantus/circuit/model';
import { circuitOf } from '@sdk/model';
import { checkStation, rightAnswer, type Context } from './check';
import { kindOf } from './kinds';
import type { Level } from './settings';
import { withRightModels } from './worksheet/answers';
import { DRAW_ID } from './worksheet/draw';
import type { Worksheet } from './worksheet/model';
import { layOut, optional, slotsOf, viewOf } from './worksheet/state';

/**
 * The seed gallery (`#/dev/<subject>/lesson/<id>`, debug mode): a lesson's sheets for many seeds,
 * in every variant and on every level, each solved as the test tools' "Solve sheet" does, so an
 * author sees at a glance which task a seed draws and whether every station can be answered.
 */

/** The seeds a gallery starts with: those the fingerprints are recorded for (src/test/fingerprints.test.ts). */
export const GALLERY_SEEDS = ['1', '2', '3', 'a', 'zz', 'q7x2k1', 'seed', 'test'];

/** How a sheet came out on a level, its stations solved one by one. */
export interface Solved {
  /** The stations asked on the level. */
  stations: number;
  /** Those whose right answer checked as right. */
  right: string[];
  /** Those the tools have no one right answer for, or are answered on the figure: by hand. */
  byHand: string[];
  /** Those whose right answer did not check as right, or that failed, with what happened. */
  wrong: { id: string; why: string }[];
}

/** The context the stations are checked in: the circuit with its right models, solved; none without a figure. */
async function contextOf(worksheet: Worksheet): Promise<Context> {
  if (!circuitOf(worksheet)) return { elements: [], solution: null };
  const elements = withRightModels(worksheet);
  return { elements, solution: await api.solveKirchhoff(toKirchhoffRequest(elements)) };
}

/** Every station of `worksheet` on `level`, given the right answer the tools find for it, in `language`. */
export async function solveSheet(worksheet: Worksheet, level: Level, language: string): Promise<Solved> {
  const context = await contextOf(worksheet);
  const slots = slotsOf(layOut(worksheet, 'desktop', viewOf(level))).filter((slot) => slot.station && !optional(slot.station));
  context.others = slots.flatMap((slot) => (slot.station!.check.type === 'value' ? [{ title: slot.station!.title, check: slot.station!.check }] : []));
  const solved: Solved = { stations: slots.length, right: [], byHand: [], wrong: [] };
  for (const slot of slots) {
    const { check } = slot.station!;
    // A27 is solved by the tools with the sheet's own circuit; marks on the figure are drawn by hand.
    if (slot.id === DRAW_ID || kindOf(check.type).onFigure) {
      solved.byHand.push(slot.id);
      continue;
    }
    try {
      const answer = await rightAnswer(check, context, language);
      if (answer === null) {
        solved.byHand.push(slot.id);
        continue;
      }
      const verdict = await checkStation(check, answer, context);
      if (verdict.kind === 'right') solved.right.push(slot.id);
      else solved.wrong.push({ id: slot.id, why: `${JSON.stringify(answer)}: ${verdict.kind}` });
    } catch (error) {
      solved.wrong.push({ id: slot.id, why: String(error) });
    }
  }
  return solved;
}
