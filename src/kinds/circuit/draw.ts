import { api, ApiError } from '@quantus/api';
import { invoke } from '@tauri-apps/api/core';
import { GRID, toKirchhoffRequest, type EditorElement } from '@quantus/circuit/model';
import { CLIPS } from '../../clips';
import { framedCircuits, judgeDrawing, type Comparison, type DrawnCircuit, type DrawProblem, type ValueField } from '../../worksheet/draw';
import type { Check, Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';

/** The value fields of the A27 editor by kind, each with its unit. */
const FIELD_UNITS: Partial<Record<EditorElement['kind'], [ValueField, string][]>> = {
  resistor: [
    ['r', '\\Omega'],
    ['ratedU', '\\mathrm{V}'],
    ['ratedP', '\\mathrm{W}'],
  ],
  voltageSource: [['u', '\\mathrm{V}']],
  currentSource: [['i', '\\mathrm{A}']],
};

/** Whether `value` fits a field of `unit`: in that unit, or a plain number taken in it. */
async function fits(value: string, unit: string): Promise<boolean> {
  const inUnit = await api.evaluate(`\\frac{${value}}{1\\,${unit}}`);
  if (inUnit.dimension === 'one') return true;
  return (await api.evaluate(value)).dimension === 'one';
}

/**
 * A27: what keeps a part's values from being read, said so a learner can mend it: a rating with
 * only one of its two values, or a value in a field of another unit (a power as a resistance),
 * with the field it belongs in. A value the engine cannot read at all is left to the comparison.
 */
export async function fieldProblem(elements: EditorElement[]): Promise<DrawProblem | null> {
  for (const e of elements) {
    const fields = FIELD_UNITS[e.kind];
    if (!fields) continue;
    for (const [field, unit] of fields) {
      const value = e[field]?.trim();
      if (!value) continue;
      try {
        if (await fits(value, unit)) continue;
        const into = (await Promise.all(fields.map(async ([other, u]) => (other !== field && (await fits(value, u)) ? other : null)))).find((f) => f !== null) ?? undefined;
        return { kind: 'field', part: e.id, value, field, ...(into ? { into } : {}) };
      } catch {
        continue;
      }
    }
    if (e.kind === 'resistor' && !e.ratedU?.trim() !== !e.ratedP?.trim()) return { kind: 'rating', part: e.id, missing: e.ratedU?.trim() ? 'ratedP' : 'ratedU' };
  }
  return null;
}

/** A27: the circuit drawn compared with the worksheet's by Quantus, then its frames and names judged. */
export async function checkDrawing(wanted: Check<'draw'>, drawn: DrawnCircuit): Promise<Verdict> {
  try {
    const problem = await fieldProblem(drawn.elements);
    if (problem) return { kind: 'drawing', problem };
    const points = (wanted.points ?? []).map((p) => ({ x: p.x / GRID, y: p.y / GRID }));
    const compare = (reference: EditorElement[], learner: EditorElement[], open: string[]) =>
      invoke<Comparison>('compare_circuits', { request: { reference: toKirchhoffRequest(reference).elements, learner: toKirchhoffRequest(learner).elements, points, open } });
    const comparison = await compare(wanted.circuit, drawn.elements, wanted.open ?? []);
    const verdict = judgeDrawing(wanted, drawn, comparison);
    if (verdict.kind !== 'drawing' || verdict.problem.kind !== 'frameMembers' || !comparison.mapping) return verdict;
    // The parts may pair another way that keeps the frames too.
    const framed = framedCircuits(wanted, drawn, comparison.mapping);
    const again = await compare(framed.reference, framed.learner, []);
    return again.mapping ? judgeDrawing(wanted, drawn, again) : verdict;
  } catch (error) {
    return { kind: 'unreadable', reason: error instanceof ApiError ? error.message : ((error as { error?: string }).error ?? String(error)) };
  }
}

/** A27: the circuit drawn from the text, from level 3. */
export const drawKind: StationKindDef<'draw', DrawnCircuit> = {
  type: 'draw',
  code: 'A27',
  group: 'circuit',
  fromLevel: 3,
  keepsDraft: true,
  empty: (wanted) => wanted.start ?? { elements: [], frames: [] },
  ready: (_, drawn) => drawn.elements?.some((e) => e.kind !== 'wire') ?? false,
  check: checkDrawing,
  clips: () => [CLIPS['draw-place'], CLIPS['draw-wire'], CLIPS['draw-inspect'], CLIPS['draw-frame']],
};
