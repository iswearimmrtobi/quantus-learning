import { expect } from 'vitest';
import { api, type CircuitValue, type Kirchhoff } from '@quantus/api';
import { toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { Random } from '../generate/random';
import { withRightModels } from '../worksheet/answers';
import { checkDrawing, checkGiven, expectedOf } from '../check';
import { filledDrawing, renameParts, VALUES, type DrawnCircuit } from '../worksheet/draw';
import { judgeAsked } from '../worksheet/lines';
import { namesOf, type ValueCheck, type Worksheet, type WorksheetFrame, type WorksheetGenerator } from '../worksheet/model';
import { layOut, slotsOf, viewOf } from '../worksheet/state';

/** What the generator tests of a family share; for the tests only. */

/** The worksheet a seed draws in a variant, with its circuit as solved once every model is right. */
export async function drawnAndSolved(generator: WorksheetGenerator, seed: string, given: string) {
  const worksheet = generator.make(new Random(seed), given);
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
    const text = typeof item.value === 'string' ? item.value : item.value.en;
    expect(value?.result, `${text} as ${item.answers[0]}`).toBeTruthy();
    const ratio = await api.evaluate(`\\frac{${text}}{${value!.result}}`);
    expect(Number(ratio.value), `${text} as ${item.answers[0]}`).toBeCloseTo(1, 9);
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
    frames: frames.map((f) => ({ id: f.id, label: f.label.de ?? f.label.en, members: f.members.map((id) => ids.get(id) ?? id), terminals: [] })),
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
      const lines = check.items.map((item) => `${item.names[0]} = ${typeof item.value === 'string' ? item.value : item.value.en}`);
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
