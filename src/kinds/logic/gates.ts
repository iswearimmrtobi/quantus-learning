import { toNetlist } from '@quantus/logic/circuit';
import type { GateKind } from '@sdk/checks';
import { logic, outputName } from '../../engine/logic';
import { circuitOf, startParts } from '../../figures/logic/draw';
import type { LogicDrawing, Verdict } from '../../worksheet/model';
import type { StationKindDef } from '../registry';
import { logicVerdict } from './common';

/** The gates a NAND-only (NOR-only) palette has, if it is one: the solution is drawn in them. */
export const onlyGates = (palette: GateKind[]): 'nand' | 'nor' | undefined =>
  palette.every((g) => g === 'nand') ? 'nand' : palette.every((g) => g === 'nor') ? 'nor' : undefined;

/**
 * A34: the gate circuit built, read by the logic mode: the switches and lamp named as the task
 * has them, the function row by row (don't cares free), only the palette's gates, then the limits.
 */
export const gatesKind: StationKindDef<'gates', LogicDrawing> = {
  type: 'gates',
  code: 'A34',
  group: 'logic',
  keepsDraft: true,
  empty: (check) => ({ logic: startParts(check.function.inputs, outputName(check.function)) }),
  ready: (_, drawing) => !!drawing?.logic?.some((p) => p.kind === 'gate'),
  async check(check, drawing): Promise<Verdict> {
    const f = check.function;
    const name = outputName(f);
    const parts = drawing.logic;
    const switches = parts.filter((p) => p.kind === 'input').map((p) => p.name);
    const missing = f.inputs.filter((input) => !switches.includes(input));
    if (missing.length || !parts.some((p) => p.kind === 'output' && p.name === name)) return logicVerdict(['names'], 'gates.names', { inputs: f.inputs.join(', '), output: name });
    const netlist = toNetlist(parts);
    if (!netlist) return logicVerdict(['circuit'], 'gates.incomplete');
    const response = await logic({ inputs: f.inputs, outputs: [{ name, source: { kind: 'circuit' } }], circuit: netlist });
    const table = response.outputs[0]?.table;
    if (response.errors.length || !table?.length) return logicVerdict(['circuit'], 'gates.incomplete');
    const rows = f.values.flatMap((v, row) => (v !== '-' && table[row] !== v ? [row] : []));
    if (rows.length) return logicVerdict(['circuit'], rows.length === 1 ? 'gates.row' : 'gates.rows', { rows: rows.join(', ') });
    const circuit = response.circuit;
    const foreign = (circuit?.counts ?? []).filter((c) => c.count > 0 && !check.palette.includes(c.gate as GateKind)).map((c) => c.gate.toUpperCase());
    if (foreign.length) return logicVerdict(['circuit'], 'gates.palette', { gates: foreign.join(', ') });
    if (check.maxGates !== undefined && circuit && circuit.gates > check.maxGates) return logicVerdict(['circuit'], 'gates.tooMany', { n: String(circuit.gates), max: String(check.maxGates) });
    const levels = circuit?.outputs.find((o) => o.name === name)?.levels;
    if (check.maxLevels !== undefined && levels !== undefined && levels > check.maxLevels) return logicVerdict(['circuit'], 'gates.tooDeep', { n: String(levels), max: String(check.maxLevels) });
    return { kind: 'right' };
  },
  rightAnswer: async (check) => ({ logic: await circuitOf(check.function.inputs, check.example, outputName(check.function), onlyGates(check.palette)) }),
};
